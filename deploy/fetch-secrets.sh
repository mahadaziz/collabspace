#!/bin/bash
# Fetches all SSM parameters under /collabspace/prod into a runtime env file
# at /opt/collabspace/.env.runtime. Compose then loads it via env_file.
#
# Run on the host. Uses the EC2 instance profile for AWS auth.
set -euo pipefail

PREFIX="/collabspace/prod"
OUT="/opt/collabspace/.env.runtime"
TMP="$(mktemp)"
trap 'rm -f "$TMP"' EXIT

aws ssm get-parameters-by-path \
	--path "$PREFIX" \
	--recursive \
	--with-decryption \
	--query 'Parameters[*].[Name,Value]' \
	--output text \
	| while IFS=$'\t' read -r name value; do
		# Strip the prefix and uppercase the key.
		key="${name#"$PREFIX/"}"
		key="$(echo "$key" | tr '[:lower:]' '[:upper:]')"
		# Single-quote the value. Compose reads single-quoted values exactly
		# as written, with no escapes or ${} expansion. (This used to use
		# printf %q, whose backslash escapes Compose kept: the "?" in
		# DATABASE_URL became "\?", so Prisma saw a database named
		# "collabspace\".) A value can't contain a single quote itself.
		case "$value" in
		*"'"*)
			echo "[fetch-secrets] $key contains a single quote; refusing to write it" >&2
			exit 1
			;;
		esac
		printf "%s='%s'\n" "$key" "$value"
	done > "$TMP"

install -m 0600 "$TMP" "$OUT"
echo "[fetch-secrets] wrote $(wc -l < "$OUT") env vars to $OUT"
