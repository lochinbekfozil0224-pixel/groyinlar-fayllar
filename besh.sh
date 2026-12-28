#!/bin/bash
# UzPlay: 5 ta o'yinni bir marta o'rnatish
export HOME=/var/www/f0352/data; U=$HOME/uzplay; export PATH=$U/node/bin:/usr/local/bin:/usr/bin:/bin:$PATH
mkdir $U/data/besh-bir 2>/dev/null || exit 0
exec > $U/data/besh.log 2>&1
date; command -v node unzip curl
R=https://raw.githubusercontent.com/lochinbekfozil0224-pixel/groyinlar-fayllar/uzplay
xato() { echo "XATO: $1"; exit 1; }
S1=ba954c0bbcd700991a92407229f4e89d6b488cfcbb501e182632fe7c26a3a492; S2=01634081d995d66651b604579076119c37a1b72556ca2df0ef439d5ad2a5118c
for n in 2 1; do
  d=$U/data/yo3$((7-n)); mkdir -p $d && cd $d || xato papka
  curl -fsSL -o p.zip $R/besh$n.zip || xato "yuklash $n"
  [ "$(sha256sum p.zip | cut -d' ' -f1)" = "$(eval echo \$S$n)" ] || xato "fayl buzuq $n"
  unzip -qo p.zip || xato "ochish $n"
  bash orn.sh || xato "ornatish $n"
done
date; echo HAMMASI TAYYOR
