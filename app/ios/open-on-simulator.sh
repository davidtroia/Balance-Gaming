#!/bin/bash
# Installs the simulator build on a simulated iPhone, opens it, and fails if the
# app isn't still running 40 seconds later. Saves launch.png and launch.log.
# Usage: app/ios/open-on-simulator.sh path/to/App.app
#
# Every simctl call has a time limit and writes to a file. The simulator keeps
# processes alive that hold on to whatever output they were given, so writing
# straight to the CI log makes the step hang for good.
set -u
app=$1
id=com.balancedigital.mardigrasmayhem
out=$PWD/launch.log
: > "$out"

say() { echo "$(date +%T) $*" | tee -a "$out"; }

# sim SECONDS ARGS...: run simctl with a time limit; its output is in $tmp.
tmp=$(mktemp)
sim() {
  local limit=$1; shift
  perl -e 'alarm shift; exec @ARGV' "$limit" xcrun simctl "$@" > "$tmp" 2>&1 < /dev/null
  local code=$?
  say "simctl $1 -> $code"
  return $code
}

fail() {
  say "FAILED: $*"
  head -c 3000 "$tmp"
  sim 30 io "$phone" screenshot launch.png
  for f in $(find ~/Library/Logs/DiagnosticReports -name 'App*' -mmin -15 2>/dev/null | head -2); do
    say "crash report $f"; head -c 6000 "$f" | tee -a "$out"
  done
  exit 1
}

phone=
sim 120 list devices available -j || fail "can't list the simulators"
read -r phone name < <(jq -r '[.devices | to_entries[] | select(.key | test("iOS-[0-9]+-[0-9]+$"))
  | {v: (.key | split("iOS-")[1] | split("-") | map(tonumber)), d: .value[] | select(.name | startswith("iPhone"))}]
  | max_by(.v) | "\(.d.udid) \(.d.name), iOS \(.v | join("."))"' "$tmp")
[ -n "$phone" ] || fail "no simulated iPhone found"
say "phone: $name ($phone)"

sim 180 boot "$phone" || fail "the phone did not start"
up=
for _ in $(seq 40); do
  sim 20 spawn "$phone" launchctl print system && grep -q com.apple.springboard.services "$tmp" && { up=1; break; }
  sleep 5
done
[ "$up" ] || fail "the home screen never came up"

sim 180 install "$phone" "$app" || fail "the app did not install"
sim 120 launch "$phone" "$id" || fail "the app did not open"
sleep 40
sim 60 io "$phone" screenshot launch.png || fail "no screenshot"
sim 60 spawn "$phone" launchctl list || fail "can't list what is running"
grep "$id" "$tmp" | tee -a "$out" | grep -qE '^[0-9]+' || fail "the app closed by itself"
say "the app is open"
sim 60 shutdown "$phone"
exit 0
