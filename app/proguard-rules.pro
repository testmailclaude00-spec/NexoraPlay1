# Keep the JavaScript bridge methods
-keepclassmembers class com.nexora.pay.MainActivity$Bridge {
    @android.webkit.JavascriptInterface <methods>;
}
