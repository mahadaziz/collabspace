#!/bin/bash
# Bootstrap script for the Collabspace application host.
# Runs once on first boot. Idempotent so re-running is safe.
set -euxo pipefail

# Update package metadata. Using dnf on Amazon Linux 2023.
dnf -y update

# Docker.
dnf -y install docker
systemctl enable --now docker
usermod -aG docker ec2-user

# Docker Compose v2 plugin (not packaged on AL2023; install the static binary).
DOCKER_PLUGINS_DIR=/usr/local/lib/docker/cli-plugins
mkdir -p "$DOCKER_PLUGINS_DIR"
COMPOSE_VERSION=v2.31.0
curl -fsSL "https://github.com/docker/compose/releases/download/$${COMPOSE_VERSION}/docker-compose-linux-x86_64" \
  -o "$DOCKER_PLUGINS_DIR/docker-compose"
chmod +x "$DOCKER_PLUGINS_DIR/docker-compose"

# CloudWatch Agent.
dnf -y install amazon-cloudwatch-agent

# Application directory. Owned by ec2-user so SSM RunCommand sessions can write there.
install -d -o ec2-user -g ec2-user -m 0755 /opt/${project_name}
install -d -o ec2-user -g ec2-user -m 0755 /opt/${project_name}/caddy-config

# Mount the persistent Caddy data EBS volume. On Nitro (t3.*) the requested
# device name /dev/sdf is exposed by the OS as /dev/nvme1n1 (the second NVMe
# disk after the root volume). The volume attachment happens after instance
# boot, so wait up to ~2 min for the device to appear.
CADDY_VOL_DEV=/dev/nvme1n1
CADDY_VOL_MOUNT=/opt/${project_name}/caddy-data
for i in $(seq 1 60); do
  [ -b "$${CADDY_VOL_DEV}" ] && break
  sleep 2
done

# Format only if the volume is blank — preserves data across instance replacement.
if ! blkid "$${CADDY_VOL_DEV}" >/dev/null 2>&1; then
  mkfs.ext4 -L caddy-data "$${CADDY_VOL_DEV}"
fi

mkdir -p "$${CADDY_VOL_MOUNT}"
CADDY_VOL_UUID=$(blkid -s UUID -o value "$${CADDY_VOL_DEV}")
if ! grep -q "$${CADDY_VOL_UUID}" /etc/fstab; then
  echo "UUID=$${CADDY_VOL_UUID} $${CADDY_VOL_MOUNT} ext4 defaults,nofail 0 2" >> /etc/fstab
fi
mountpoint -q "$${CADDY_VOL_MOUNT}" || mount "$${CADDY_VOL_MOUNT}"

# CloudWatch Agent config: tail Docker container logs into the per-service log groups.
cat >/opt/aws/amazon-cloudwatch-agent/etc/amazon-cloudwatch-agent.json <<'CWAGENT'
{
  "logs": {
    "logs_collected": {
      "files": {
        "collect_list": [
          {
            "file_path": "/var/lib/docker/containers/*/*-json.log",
            "log_group_name": "/${project_name}/docker",
            "log_stream_name": "{instance_id}/{hostname}",
            "timezone": "UTC"
          }
        ]
      }
    }
  }
}
CWAGENT

systemctl enable amazon-cloudwatch-agent
/opt/aws/amazon-cloudwatch-agent/bin/amazon-cloudwatch-agent-ctl \
  -a fetch-config \
  -m ec2 \
  -c file:/opt/aws/amazon-cloudwatch-agent/etc/amazon-cloudwatch-agent.json \
  -s

# Mark first boot complete. Future deploys check this file before pulling images.
date -u +%FT%TZ > /opt/${project_name}/first-boot.txt
