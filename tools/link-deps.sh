#!/bin/sh
# Ambiente sem rede: liga node_modules aos pacotes já instalados em /opt/npm-tools.
# Em um ambiente com rede, use `npm install` (as versões estão fixadas no package.json).
set -e
SRC=${NPM_TOOLS:-/opt/npm-tools/node_modules}
cd "$(dirname "$0")/.."
mkdir -p node_modules/@types
for pkg in react react-dom react-icons scheduler playwright playwright-core typescript sharp; do
  if [ ! -e "$SRC/$pkg" ]; then echo "faltando: $SRC/$pkg" >&2; exit 1; fi
  ln -sfn "$SRC/$pkg" "node_modules/$pkg"
done
ln -sfn "$SRC/@types/node" node_modules/@types/node
echo "node_modules ligado a $SRC"
