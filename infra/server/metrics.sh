#!/bin/bash
# Sends the three figures the alarms watch, once a minute.
. "$(dirname "$0")/common.sh"

ok=0
if healthy; then ok=1; fi
disk=$(df --output=pcent / | tail -n 1 | tr -dc 0-9)
memory=$(awk '/^MemTotal:/ { total = $2 } /^MemAvailable:/ { free = $2 } END { printf "%d", (total - free) * 100 / total }' /proc/meminfo)

aws cloudwatch put-metric-data --namespace SatvikUrja --metric-data \
  "MetricName=Healthy,Value=$ok" \
  "MetricName=DiskUsedPercent,Value=$disk,Unit=Percent" \
  "MetricName=MemoryUsedPercent,Value=$memory,Unit=Percent"
