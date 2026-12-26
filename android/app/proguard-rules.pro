# WebView calls these methods by name from JavaScript.
-keepattributes RuntimeVisibleAnnotations
-keep class com.tamvakti.app.MainActivity$WebAppInterface {
    @android.webkit.JavascriptInterface <methods>;
}
