package app.wishlist2friends.core.model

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
    }

    @Test
    fun `rejects zero, negative and sub-cent amounts`() {
        assertNull(Money.parseBrl("0"))
        assertNull(Money.parseBrl("-3"))
        assertNull(Money.parseBrl("1,234"))
        assertNull(Money.parseBrl("abc"))
    }

    @Test
    fun `formats BRL with the Brazilian locale`() {
        // NumberFormat uses a non-breaking space after the symbol.
        assertEquals("R$ 12,50", Money(1250).format())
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

    private fun sampleItem(desired: Int) = WishlistItem(
        id = "i1", title = "Livro", url = null, imageUrl = null, price = null, storeDomain = null,
        priority = Priority.MEDIUM, desiredQuantity = desired, note = null,
    )

    private fun samplePool(target: Long, confirmed: Long) = Pool(
        id = "p1", itemId = "i1", target = Money(target), declared = Money(confirmed), confirmed = Money(confirmed),
        open = true, ownerName = "Ana", payment = null, myContributions = emptyList(),
    )
}
