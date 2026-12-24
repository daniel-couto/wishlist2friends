package br.com.wish2friends.core.model

import java.time.ZoneId
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class ModelTest {
    @Test
    fun `parses amounts typed in Brazilian format`() {
        assertEquals(1200L, Money.parseBrl("12"))
        assertEquals(1250L, Money.parseBrl("12,5"))
        assertEquals(123456L, Money.parseBrl("R$ 1.234,56"))
        assertEquals(129900L, Money.parseBrl("1.299"))
    }

    @Test
    fun `a dot typed as the decimal separator is not read as thousands`() {
        assertEquals(1250L, Money.parseBrl("12.50"))
        assertEquals(129990L, Money.parseBrl("1299.90"))
    }

    @Test
    fun `an amount prefilled in a field parses back to itself`() {
        listOf(5L, 1250L, 129900L).forEach { assertEquals(it, Money.parseBrl(Money(it).toInput())) }
    }

    @Test
    fun `rejects zero, negative and sub-cent amounts`() {
        assertNull(Money.parseBrl("0"))
        assertNull(Money.parseBrl("-3"))
        assertNull(Money.parseBrl("1,234"))
        assertNull(Money.parseBrl("abc"))
        assertNull(Money.parseBrl(""))
        assertNull(Money.parseBrl("99999999999999999999"))
    }

    @Test
    fun `formats BRL with the Brazilian locale`() {
        // NumberFormat uses a non-breaking space after the symbol.
        assertEquals("R$ 12,50", Money(1250).format())
    }

    @Test
    fun `timestamps become days in the phone's time zone`() {
        val saoPaulo = ZoneId.of("America/Sao_Paulo")
        assertEquals("23/12/2026", formatDay("2026-12-24T01:30:00.000Z", saoPaulo))
        assertEquals("", formatDay("yesterday", saoPaulo))
    }

    @Test
    fun `friend item availability never goes below zero`() {
        val item = FriendItem(sampleItem(desired = 2), reservedQuantity = 3, myReservedQuantity = 0)
        assertEquals(0, item.available)
        assertFalse(item.canReserve)
        val mine = FriendItem(sampleItem(desired = 2), reservedQuantity = 1, myReservedQuantity = 1)
        assertTrue(mine.canReserve)
        assertTrue(mine.reservedByMe)
    }

    @Test
    fun `pool progress is clamped to the target`() {
        val pool = samplePool(target = 1000, confirmed = 1500)
        assertEquals(1f, pool.progress)
        assertEquals(0.25f, samplePool(target = 1000, confirmed = 250).progress)
    }

    @Test
    fun `notes with links are told apart from plain text`() {
        listOf("https://golpe.example", "veja www.golpe.example", "WWW.x", "x://y").forEach { assertTrue(it, hasLink(it)) }
        listOf("Porque sim!", "awww. que fofo", "às 10:30 // sala 2").forEach { assertFalse(it, hasLink(it)) }
    }

    @Test
    fun `round amounts have no cents`() {
        assertEquals("R$\u00A01.500", formatWholeReais(1500))
    }

    private fun sampleItem(desired: Int) = WishlistItem(
        id = "i1", title = "Livro", url = null, imageUrl = null, price = null, storeDomain = null,
        priority = Priority.MEDIUM, desiredQuantity = desired, note = null,
    )

    private fun samplePool(target: Long, confirmed: Long) = Pool(
        id = "p1", itemId = "i1", target = Money(target), declared = Money(confirmed), confirmed = Money(confirmed),
        open = true, ownerName = "Ana", payment = null, myContributions = emptyList(),
    )
}
