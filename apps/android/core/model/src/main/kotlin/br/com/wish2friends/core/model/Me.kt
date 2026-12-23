package br.com.wish2friends.core.model

import kotlinx.serialization.Serializable

@Serializable
data class Me(val id: String, val name: String, val email: String)
