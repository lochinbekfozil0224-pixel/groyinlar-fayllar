#!/bin/bash
# UzPlay: kino bo'limiga jonli efir (3 ta fayl). Eski nusxa: ~/uzplay/data/z33
export PATH=$HOME/uzplay/node/bin:/usr/local/bin:/usr/bin:/bin:$PATH; U=$HOME/uzplay; Z=$U/data/z33; D=$U/data/yo37
xato() { echo "XATO: $1"; exit 1; }; r() { sha256sum "$1" | cut -d' ' -f1; }
mkdir -p $D $Z && cd $D || xato papka
[ "$(r $U/film.js)" = 39f003f377005799c8306b102cda14e74e26206d2fc7e2ae20578b9ef18472fe ] && [ "$(r $U/public/lib/film.js)" = 8ba408368a465d8b6b299eb2f3062878be72b3e8289edaa47d2739bf8125e566 ] && [ "$(r $U/public/index.html)" = 1c9a3842ca82b57911694b1882a25a9e4c8302333da622b120383ca9a404dd3c ] || xato "saytdagi fayllar kutilgandan boshqacha"
curl -fsSL -o p.zip https://raw.githubusercontent.com/lochinbekfozil0224-pixel/groyinlar-fayllar/uzplay/efir.zip || xato yuklash
[ "$(r p.zip)" = 20907a6ecf93ef13617bdba2b3805384fba13cf2eebab5ea433119daeb7a9fda ] || xato "fayl buzuq"; unzip -qo p.zip && node --check film.js || xato ochish
cp $U/film.js $Z/srv-film.js; cp $U/public/lib/film.js $U/public/index.html $Z/; cp $U/data/baza.db $Z/
cp -r public/. $U/public/ && cp film.js $U/film.js || xato nusxa
cd $U; bash yur.sh qayta; sleep 4; for p in / /lib/film.js /lib/sayt.js /api/bor; do curl -s -o /dev/null -w "$p %{http_code}\n" http://127.0.0.1:${PORT:-18790}$p; done; tail -2 data/log.txt; echo EFIR TAYYOR
