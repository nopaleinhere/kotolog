package com.sedate.kotolog.auth

import android.app.Activity
import androidx.credentials.CredentialManager
import androidx.credentials.CustomCredential
import androidx.credentials.GetCredentialRequest
import androidx.credentials.exceptions.GetCredentialCancellationException
import androidx.credentials.exceptions.GetCredentialException
import com.google.android.libraries.identity.googleid.GetSignInWithGoogleOption
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch

/**
 * Native Google Sign-In using Android Credential Manager.
 * Displays the system account picker sheet directly with KotoLog's app name and icon
 * instead of opening a browser showing `*.firebaseapp.com`.
 */
object GoogleCredentialAuth {
    interface Callback {
        fun onIdToken(idToken: String)
        fun onCancelled()
        fun onFallbackToWebOAuth()
    }

    @JvmStatic
    fun signIn(activity: Activity, callback: Callback) {
        val resId = activity.resources.getIdentifier(
            "default_web_client_id",
            "string",
            activity.packageName,
        )
        if (resId == 0) {
            callback.onFallbackToWebOAuth()
            return
        }
        val webClientId = activity.getString(resId).trim()
        if (webClientId.isEmpty()) {
            callback.onFallbackToWebOAuth()
            return
        }

        val googleOption = GetSignInWithGoogleOption.Builder(webClientId).build()
        val request = GetCredentialRequest.Builder()
            .addCredentialOption(googleOption)
            .build()

        val credentialManager = CredentialManager.create(activity)
        CoroutineScope(Dispatchers.Main).launch {
            try {
                val result = credentialManager.getCredential(
                    context = activity,
                    request = request,
                )
                val cred = result.credential
                if (cred is CustomCredential &&
                    cred.type == GoogleIdTokenCredential.TYPE_GOOGLE_ID_TOKEN_CREDENTIAL
                ) {
                    val tokenCred = GoogleIdTokenCredential.createFrom(cred.data)
                    callback.onIdToken(tokenCred.idToken)
                } else {
                    callback.onFallbackToWebOAuth()
                }
            } catch (_: GetCredentialCancellationException) {
                callback.onCancelled()
            } catch (_: GetCredentialException) {
                callback.onFallbackToWebOAuth()
            } catch (_: Throwable) {
                callback.onFallbackToWebOAuth()
            }
        }
    }
}
