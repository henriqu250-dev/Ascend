#!/bin/sh
# Gera os subsets das fontes (latim + português) em WOFF a partir das fontes OFL do sistema.
# Executar uma vez; os arquivos gerados ficam versionados em src/ui/fonts/.
# WOFF (zlib) porque o módulo brotli, necessário para WOFF2, não está disponível no ambiente.
set -e
cd "$(dirname "$0")/.."
OFL=/usr/share/fonts/truetype/google-fonts/ofl
OUT=src/ui/fonts
mkdir -p "$OUT" public/licenses
U="U+0020-007E,U+00A0-00FF,U+0131,U+0152-0153,U+02C6,U+02DA,U+02DC,U+2013-2014,U+2018-201E,U+2022,U+2026,U+20AC,U+2192,U+2212"
sub() { pyftsubset "$1" --unicodes="$U" --layout-features='kern,liga,calt,tnum,lnum,onum,smcp,c2sc' --flavor=woff --output-file="$2" 2>/dev/null; }
sub "$OFL/cardo/Cardo-Regular.ttf"      "$OUT/cardo-400.woff"
sub "$OFL/cardo/Cardo-Italic.ttf"       "$OUT/cardo-400-italic.woff"
sub "$OFL/cardo/Cardo-Bold.ttf"         "$OUT/cardo-700.woff"
sub "$OFL/firasans/FiraSans-Regular.ttf"  "$OUT/fira-sans-400.woff"
sub "$OFL/firasans/FiraSans-Medium.ttf"   "$OUT/fira-sans-500.woff"
sub "$OFL/firasans/FiraSans-SemiBold.ttf" "$OUT/fira-sans-600.woff"
cp "$OFL/cardo/OFL.txt"    public/licenses/Cardo-OFL.txt
cp "$OFL/firasans/OFL.txt" public/licenses/FiraSans-OFL.txt
ls -l "$OUT"
