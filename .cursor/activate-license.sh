#!/usr/bin/env bash
# Activates a Unity Editor license from environment secrets so that batch-mode
# operations (project import, tests, builds) can run. Runs on every boot.
#
# Provide ONE of the following via Cloud Agent secrets:
#   * UNITY_LICENSE  - full contents of a Personal (free) .ulf license file,
#                      obtained by uploading .cursor/Unity_v6000.3.1f1.alf to
#                      https://license.unity3d.com/manual
#   * UNITY_SERIAL + UNITY_EMAIL + UNITY_PASSWORD - for a Plus/Pro serial.
set -euo pipefail

UNITY_VERSION="6000.3.1f1"
UNITY_BIN="/opt/unity/${UNITY_VERSION}/Editor/Unity"

if [ ! -x "${UNITY_BIN}" ]; then
  echo "[license] Unity Editor not installed; run .cursor/install.sh first." >&2
  exit 0
fi

if [ -n "${UNITY_LICENSE:-}" ]; then
  echo "[license] Activating Unity Personal license from UNITY_LICENSE..."
  ulf="$(mktemp --suffix=.ulf)"
  printf '%s' "${UNITY_LICENSE}" > "${ulf}"
  xvfb-run -a "${UNITY_BIN}" -batchmode -nographics -quit -logFile - \
    -manualLicenseFile "${ulf}" || true
  rm -f "${ulf}"
elif [ -n "${UNITY_SERIAL:-}" ] && [ -n "${UNITY_EMAIL:-}" ] && [ -n "${UNITY_PASSWORD:-}" ]; then
  echo "[license] Activating Unity license from serial..."
  xvfb-run -a "${UNITY_BIN}" -batchmode -nographics -quit -logFile - \
    -serial "${UNITY_SERIAL}" -username "${UNITY_EMAIL}" -password "${UNITY_PASSWORD}"
else
  echo "[license] No Unity license secrets found."
  echo "[license] Set UNITY_LICENSE (Personal .ulf) or UNITY_SERIAL+UNITY_EMAIL+UNITY_PASSWORD (Plus/Pro)."
fi
