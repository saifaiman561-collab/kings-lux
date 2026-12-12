package com.kingslux.store

import android.annotation.SuppressLint
import android.app.Activity
import android.content.Intent
import android.graphics.Color
import android.net.Uri
import android.os.Bundle
import android.provider.MediaStore
import android.view.View
import android.webkit.CookieManager
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.activity.OnBackPressedCallback
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.swiperefreshlayout.widget.SwipeRefreshLayout

class MainActivity : AppCompatActivity() {

    private lateinit var webView: WebView
    private lateinit var swipeRefresh: SwipeRefreshLayout
    private var filePathCallback: ValueCallback<Array<Uri>>? = null

    private val fileChooserLauncher = registerForActivityResult(
        ActivityResultContracts.StartActivityForResult()
    ) { result ->
        val callback = filePathCallback
        filePathCallback = null
        if (callback == null) return@registerForActivityResult

        val results: Array<Uri>? = when {
            result.resultCode != Activity.RESULT_OK -> null
            result.data?.clipData != null && result.data!!.clipData!!.itemCount > 0 -> {
                val clip = result.data!!.clipData!!
                Array(clip.itemCount) { i -> clip.getItemAt(i).uri }
            }
            result.data?.data != null -> arrayOf(result.data!!.data!!)
            else -> null
        }
        callback.onReceiveValue(results)
    }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        window.statusBarColor = Color.parseColor("#07060A")
        window.navigationBarColor = Color.parseColor("#07060A")

        swipeRefresh = SwipeRefreshLayout(this).apply {
            setColorSchemeColors(
                Color.parseColor("#F0C14B"),
                Color.parseColor("#FF2D78")
            )
            setProgressBackgroundColorSchemeColor(Color.parseColor("#140C12"))
        }

        webView = WebView(this).apply {
            setBackgroundColor(Color.parseColor("#07060A"))
            overScrollMode = View.OVER_SCROLL_NEVER

            settings.apply {
                javaScriptEnabled = true
                domStorageEnabled = true
                databaseEnabled = true
                allowFileAccess = true
                allowContentAccess = true
                useWideViewPort = true
                loadWithOverviewMode = true
                cacheMode = WebSettings.LOAD_DEFAULT
                mediaPlaybackRequiresUserGesture = false
                setSupportMultipleWindows(false)
            }

            CookieManager.getInstance().setAcceptCookie(true)
            CookieManager.getInstance().setAcceptThirdPartyCookies(this, true)

            webViewClient = object : WebViewClient() {
                override fun shouldOverrideUrlLoading(
                    view: WebView?,
                    request: WebResourceRequest?
                ): Boolean {
                    val uri = request?.url ?: return false
                    val url = uri.toString()
                    val host = uri.host.orEmpty()

                    if (url.startsWith("tel:") || url.startsWith("mailto:") ||
                        url.startsWith("whatsapp:") || host.contains("wa.me") ||
                        host.contains("whatsapp.com")
                    ) {
                        runCatching {
                            startActivity(Intent(Intent.ACTION_VIEW, uri))
                        }
                        return true
                    }

                    return false
                }

                override fun onPageFinished(view: WebView?, url: String?) {
                    super.onPageFinished(view, url)
                    swipeRefresh.isRefreshing = false
                }

                override fun onReceivedError(
                    view: WebView?,
                    request: WebResourceRequest?,
                    error: WebResourceError?
                ) {
                    super.onReceivedError(view, request, error)
                    if (request?.isForMainFrame == true) {
                        swipeRefresh.isRefreshing = false
                        val offlineHtml = """
                            <!doctype html>
                            <html lang="ar" dir="rtl">
                            <head>
                              <meta charset="utf-8"/>
                              <meta name="viewport" content="width=device-width,initial-scale=1"/>
                              <style>
                                body{margin:0;background:#07060A;color:#FFF6E8;font-family:sans-serif;
                                display:flex;align-items:center;justify-content:center;min-height:100vh;padding:24px;text-align:center}
                                .card{background:#140C12;border:1px solid #D4A017;border-radius:24px;padding:28px;max-width:340px}
                                h1{color:#F0C14B;font-size:20px;margin:0 0 10px}
                                p{color:#CDB8A4;font-size:14px;line-height:1.7;margin:0 0 18px}
                                button{background:linear-gradient(135deg,#FFF1B8,#D4A017,#8A6410);color:#07060A;
                                border:0;border-radius:16px;padding:12px 24px;font-weight:800;font-size:14px}
                              </style>
                            </head>
                            <body>
                              <div class="card">
                                <h1>Kings Lux</h1>
                                <p>تعذر الاتصال بالمتجر. تأكد من اتصال الإنترنت ثم أعد المحاولة.</p>
                                <button onclick="location.href='${BuildConfig.STORE_URL}'">إعادة المحاولة</button>
                              </div>
                            </body>
                            </html>
                        """.trimIndent()
                        view?.loadDataWithBaseURL(null, offlineHtml, "text/html", "UTF-8", null)
                    }
                }
            }

            webChromeClient = object : WebChromeClient() {
                override fun onShowFileChooser(
                    webView: WebView?,
                    filePathCallback: ValueCallback<Array<Uri>>?,
                    fileChooserParams: FileChooserParams?
                ): Boolean {
                    this@MainActivity.filePathCallback?.onReceiveValue(null)
                    this@MainActivity.filePathCallback = filePathCallback

                    val allowMultiple = fileChooserParams?.mode == FileChooserParams.MODE_OPEN_MULTIPLE
                    val contentIntent = Intent(Intent.ACTION_GET_CONTENT).apply {
                        addCategory(Intent.CATEGORY_OPENABLE)
                        type = "image/*"
                        putExtra(Intent.EXTRA_ALLOW_MULTIPLE, allowMultiple)
                        addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                    }
                    val galleryIntent = Intent(
                        Intent.ACTION_PICK,
                        MediaStore.Images.Media.EXTERNAL_CONTENT_URI
                    ).apply {
                        type = "image/*"
                        putExtra(Intent.EXTRA_ALLOW_MULTIPLE, allowMultiple)
                        addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                    }
                    val chooser = Intent.createChooser(contentIntent, "اختر صوراً من المعرض").apply {
                        putExtra(Intent.EXTRA_INITIAL_INTENTS, arrayOf(galleryIntent))
                    }
                    runCatching {
                        fileChooserLauncher.launch(chooser)
                    }.onFailure {
                        this@MainActivity.filePathCallback?.onReceiveValue(null)
                        this@MainActivity.filePathCallback = null
                    }
                    return true
                }
            }
        }

        swipeRefresh.addView(webView)
        swipeRefresh.setOnRefreshListener {
            webView.reload()
        }

        setContentView(swipeRefresh)

        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                if (webView.canGoBack()) {
                    webView.goBack()
                } else {
                    finish()
                }
            }
        })

        if (savedInstanceState == null) {
            webView.loadUrl(BuildConfig.STORE_URL)
        } else {
            webView.restoreState(savedInstanceState)
        }
    }

    override fun onSaveInstanceState(outState: Bundle) {
        super.onSaveInstanceState(outState)
        webView.saveState(outState)
    }

    override fun onDestroy() {
        webView.destroy()
        super.onDestroy()
    }
}
