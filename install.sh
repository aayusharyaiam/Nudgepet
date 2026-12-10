#!/bin/sh
# Installs Nudgepet for the current user on any x86_64 Linux. No root needed.
#   curl -fsSL https://raw.githubusercontent.com/aayusharyaiam/Nudgepet/main/install.sh | sh
#   sh install.sh uninstall
set -eu

repo="aayusharyaiam/Nudgepet"
dir="${XDG_DATA_HOME:-$HOME/.local/share}/nudgepet"
bin="$HOME/.local/bin/nudgepet"
data="${XDG_DATA_HOME:-$HOME/.local/share}"

if [ "${1:-}" = "uninstall" ]; then
  rm -rf "$dir" "$bin" "$data/applications/nudgepet.desktop" "$data/icons/hicolor/256x256/apps/nudgepet.png"
  echo "Nudgepet removed. Your settings in ~/.config were kept."
  exit 0
fi

[ "$(uname -m)" = "x86_64" ] || { echo "Only x86_64 is supported." >&2; exit 1; }

url="${NUDGEPET_TARBALL:-$(curl -fsSL "https://api.github.com/repos/$repo/releases/latest" \
  | grep -o "https://[^\"]*-x64\.tar\.gz" | head -n 1)}"
[ -n "$url" ] || { echo "No release found at https://github.com/$repo/releases" >&2; exit 1; }

tmp="$(mktemp -d "${TMPDIR:-$HOME}/.nudgepet-install.XXXXXX")"
trap 'rm -rf "$tmp"' EXIT
echo "Downloading $url"
curl -fL --progress-bar -o "$tmp/nudgepet.tar.gz" "$url"
mkdir -p "$tmp/app"
tar -xzf "$tmp/nudgepet.tar.gz" -C "$tmp/app" --strip-components=1

rm -rf "$dir"
mkdir -p "$(dirname "$dir")" "$(dirname "$bin")" "$data/applications" "$data/icons/hicolor/256x256/apps"
mv "$tmp/app" "$dir"
ln -sf "$dir/nudgepet" "$bin"
icon="$data/icons/hicolor/256x256/apps/nudgepet.png"
curl -fsSL -o "$icon" "https://raw.githubusercontent.com/$repo/main/assets/icons/256x256.png" || true
cat > "$data/applications/nudgepet.desktop" <<DESKTOP
[Desktop Entry]
Type=Application
Name=Nudgepet
Comment=Tells you when an AI agent needs you
Exec=$dir/nudgepet %U
Icon=nudgepet
Categories=Utility;
Terminal=false
DESKTOP

echo "Installed. Run: nudgepet   (add ~/.local/bin to PATH if it is not found)"
for tool in swayidle spd-say espeak-ng; do
  command -v "$tool" >/dev/null 2>&1 || echo "Recommended, not installed: $tool"
done
