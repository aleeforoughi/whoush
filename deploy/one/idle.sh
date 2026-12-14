#!/usr/bin/env bash
# Per use, like Qooe Design and Qooe Film: the machine switches itself off after IDLE_MIN minutes with nobody connected.
# Qooe Account starts it again when an admin opens qooe.ai/one. Run every minute by qooe-one-idle.timer.
set -u
IDLE_MIN=${QOOE_ONE_IDLE_MIN:-30}
MARK=/run/qooe-one-active
[ -f "$MARK" ] || touch "$MARK"                                  # a fresh boot counts as activity
# an open chat keeps its event stream connected, so a turn in progress counts as a connection
conns=$(ss -Htn state established '( sport = :3798 )' 2>/dev/null | wc -l)
if [ "$conns" -gt 0 ]; then touch "$MARK"; exit 0; fi
idle=$(( $(date +%s) - $(stat -c %Y "$MARK") ))
if [ "$idle" -gt $(( IDLE_MIN * 60 )) ]; then
  logger -t qooe-one "idle ${idle}s: stopping this machine (it starts again on the next visit)"
  /usr/sbin/shutdown -h now
fi
