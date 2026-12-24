# kotlinx.serialization and Retrofit ship their own consumer rules; nothing app-specific yet.

# Credential Manager finds its Google Play services provider by class name (ADR-0043).
-if class androidx.credentials.CredentialManager
-keep class androidx.credentials.playservices.** { *; }
