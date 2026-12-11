#!/bin/sh
# Regenerar con fonttools y brotli. El resto de alfabetos usa las fuentes completas.
set -eu
for name in century century-bold heavy press-start; do
  pyftsubset "public/fonts/$name.woff2" \
    --unicodes="U+0000-036F,U+1E00-1EFF,U+2000-21FF,U+2212,U+2600-26FF,U+FB00-FB06" \
    --flavor=woff2 --output-file="public/fonts/$name-latin.woff2"
done
