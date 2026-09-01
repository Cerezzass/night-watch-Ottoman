#!/usr/bin/env bash
# Idempotent bootstrap for the night-watch-Ottoman Unity project.
# Installs the system libraries the Unity Editor needs on Linux and the
# pinned Unity Editor itself. Safe to re-run: it skips work already done.
set -euo pipefail

UNITY_VERSION="6000.3.1f1"
UNITY_REVISION="37142da19a94"
UNITY_ROOT="/opt/unity/${UNITY_VERSION}"
UNITY_BIN="${UNITY_ROOT}/Editor/Unity"

echo "[install] Installing system dependencies for the Unity Editor..."
sudo apt-get update -qq
sudo DEBIAN_FRONTEND=noninteractive apt-get install -y -qq \
  xvfb \
  libgtk-3-0 libglu1-mesa libgl1 libasound2t64 libnss3 libxss1 libxtst6 \
  libxrandr2 libxcursor1 libxi6 libsecret-1-0 libgbm1 libxkbcommon0 libpulse0 \
  libnspr4 libatk1.0-0 libatk-bridge2.0-0 libcups2 libdrm2 libxcomposite1 \
  libxdamage1 libxfixes3 libpango-1.0-0 libcairo2

if [ ! -x "${UNITY_BIN}" ]; then
  echo "[install] Downloading Unity Editor ${UNITY_VERSION} (~4.4 GB)..."
  sudo mkdir -p /opt/unity
  sudo chown "$(id -un)":"$(id -gn)" /opt/unity
  mkdir -p "${UNITY_ROOT}"
  tmp="$(mktemp -d)"
  curl -fL --retry 4 --retry-delay 4 -o "${tmp}/Unity.tar.xz" \
    "https://download.unity3d.com/download_unity/${UNITY_REVISION}/LinuxEditorInstaller/Unity-${UNITY_VERSION}.tar.xz"
  echo "[install] Extracting Unity Editor..."
  tar -xf "${tmp}/Unity.tar.xz" -C "${UNITY_ROOT}"
  rm -rf "${tmp}"
else
  echo "[install] Unity Editor already present at ${UNITY_BIN}; skipping download."
fi

echo "[install] Unity Editor version:"
"${UNITY_BIN}" -version

echo "[install] Done."
