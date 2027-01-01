#!/bin/bash
# Installs the simulator build on a simulated iPhone, opens it, and fails if the
# app isn't still running 15 seconds later. Saves launch.png and launch.log.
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
  local limit=$1 began=$SECONDS; shift
  perl -e 'alarm shift; exec @ARGV' "$limit" xcrun simctl "$@" > "$tmp" 2>&1 < /dev/null
  local code=$?
  say "simctl $1 -> $code after $((SECONDS - began))s"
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

# These machines draw the phone without a graphics card. If that swamps them, stop
# the phone, or the whole job hangs and its log is lost.
( trap 'kill $nap' TERM; sleep 540 & nap=$!; wait $nap && sudo pkill -9 -f 'launchd_sim|CoreSimulator' ) > /dev/null 2>&1 &
watchdog=$!
sudo renice -n -20 -p $watchdog $$ $(pgrep -f 'Runner\.(Listener|Worker)') > /dev/null 2>&1
trap 'kill $watchdog 2>/dev/null' EXIT

phone=
sim 120 list devices available -j || fail "can't list the simulators"
read -r phone name < <(jq -r '[.devices | to_entries[] | select(.key | test("iOS-[0-9]+-[0-9]+$"))
  | {v: (.key | split("iOS-")[1] | split("-") | map(tonumber)), d: .value[] | select(.name | startswith("iPhone"))}]
  | (map(.v) | max) as $v | map(select(.v == $v)) | (map(select(.d.name | test("[0-9]e$"))) + .)[0] | "\(.d.udid) \(.d.name), iOS \(.v | join("."))"' "$tmp")
[ -n "$phone" ] || fail "no simulated iPhone found"
say "phone: $name ($phone)"

sim 180 boot "$phone" || fail "the phone did not start"
# A new phone spends its first minutes setting itself up and keeps the machine
# busy, so give each step long enough to finish, and a second go.
insist() {
  local what=$1; shift
  for _ in 1 2; do
    sim 200 "$@" && return
    say "load:$(uptime | sed 's/.*averages*://'); busiest: $(ps -Aceo pcpu,comm -r | sed -n 2,5p | tr -s ' \n' ' ')"
    sleep 10
  done
  fail "the app did not $what"
}
calm() { pgrep -f 'launchd_sim|CoreSimulator' | xargs sudo renice -n 15 -p > /dev/null 2>&1; }
calm
insist install install "$phone" "$app"
insist open launch "$phone" "$id"
calm
sleep 15
sim 60 io "$phone" screenshot launch.png || fail "no screenshot"
sim 60 spawn "$phone" launchctl list || fail "can't list what is running"
grep "$id" "$tmp" | tee -a "$out" | grep -qE '^[0-9]+' || fail "the app closed by itself"
say "the app is open"
sim 30 terminate "$phone" "$id"
sim 60 shutdown "$phone"
exit 0
