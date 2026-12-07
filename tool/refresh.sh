#!/bin/zsh
# Re-reads both apps and rewrites the dashboard's data files:
#   the catalogue, prices and money terms (xx), the workers and their week
#   (xx Worker), the screen list and tests of both, and the icons.
# Run it after changing either app:   ./tool/refresh.sh
set -e
HERE=${0:A:h}
ROOT=${HERE:h}
DESK=${ROOT:h}
TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT

echo "• xx: الكتالوج والأسعار"
(cd "$DESK/xx" && OUT="$TMP/customer.json" flutter test "$HERE/export_customer_test.dart" >/dev/null)
echo "• xx Worker: العمال وأسبوعهم"
(cd "$DESK/xx Worker" && OUT="$TMP/worker.json" flutter test "$HERE/export_worker_test.dart" >/dev/null)

echo "• صور الخدمات (360 بكسل)"
mkdir -p "$ROOT/img/services" "$ROOT/img/trades" "$ROOT/img/providers"
for f in "$DESK/xx/assets/images/catalog/"*.jpg; do
  out="$ROOT/img/services/${f:t}"
  [[ -f "$out" && "$out" -nt "$f" ]] || sips -s format jpeg -s formatOptions 70 --resampleWidth 360 "$f" --out "$out" >/dev/null
done
for f in "$DESK/xx/assets/images/"*.jpg "$DESK/xx Worker/assets/images/"*.jpg; do
  out="$ROOT/img/trades/${f:t}"
  [[ -f "$out" && "$out" -nt "$f" ]] || sips -s format jpeg -s formatOptions 70 --resampleWidth 360 "$f" --out "$out" >/dev/null
done
cp "$DESK/xx/assets/images/providers/"*.png "$ROOT/img/providers/"

python3 -I "$HERE/build_data.py" "$TMP/customer.json" "$TMP/worker.json"
echo "تم. افتح index.html من جديد."
