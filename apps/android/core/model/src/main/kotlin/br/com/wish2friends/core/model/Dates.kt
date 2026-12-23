package br.com.wish2friends.core.model

import java.time.Instant
import java.time.ZoneId
import java.time.format.DateTimeFormatter

private val DAY = DateTimeFormatter.ofPattern("dd/MM/yyyy")

/** An API timestamp ("2026-12-23T18:00:00.000Z") as a day in the phone's time zone; empty when unreadable. */
fun formatDay(timestamp: String, zone: ZoneId = ZoneId.systemDefault()): String =
    runCatching { DAY.format(Instant.parse(timestamp).atZone(zone)) }.getOrDefault("")
