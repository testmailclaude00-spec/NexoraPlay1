# Nexora Pay - Android Studio project (APK)

Poori mockup app (`app/src/main/assets/www`) ek WebView ke andar chalti hai. Camera, gallery, receipt Save / Share,
PDF, Back button aur **App icon + naam badalna (Admin > 15)** sab iske saath set hai.

## 1) APK kaise banayen
1. Android Studio kholen -> **Open** -> yeh `NexoraPay` folder chunen.
2. Pehli bar Gradle sync mein thora waqt lagta hai (internet chahiye). Agar Studio "Update AGP / Gradle" pooche to **Update** kar den.
   JDK 17 chahiye (Android Studio ke saath aata hai: Settings > Build Tools > Gradle > Gradle JDK = jbr-17).
3. Menu: **Build > Build Bundle(s) / APK(s) > Build APK(s)**. Ready hone par "locate" dabayen:
   `app/build/outputs/apk/debug/app-debug.apk`
4. Yeh file phone mein bhej kar install karen (Settings mein "Install unknown apps" allow karna parta hai).
   Ya phone USB se laga kar Studio mein green **Run** button dabayen.
5. Dusron ko dene / Play Store ke liye: **Build > Generate Signed App Bundle / APK** (apni keystore banani hogi, usay mehfooz rakhen).

## 2) App ka naam (icon ke neeche) - APK banane se PEHLE
`app/src/main/res/values/strings.xml` kholen. Yahan 3 naam hain: Nexora (default), Timer, JazzCash (`app_name_1` ... `app_name_3`).
Naam N, icon N (`ic_logoN`) ke saath jorta hai. Jo likhna hai likh den, phir APK banayen.

## 3) Icons badalna ya naye jorna - APK banane se PEHLE
Abhi 3 icon lage hain: Nexora, Timer, JazzCash (original images `design/` folder mein hain).
1. `app/src/main/res` par right-click -> **New > Image Asset**.
2. Icon Type: *Launcher Icons (Adaptive and Legacy)*. Name: `ic_logo1`. Foreground layer mein apna logo chunen, **Scaling / Trim** se crop-adjust karen, Background layer mein rang chunen.
3. **Next > Finish**. Agar "files will be overwritten" aaye to Yes karen.
4. `ic_logo2`, `ic_logo3` ke liye dohrayen. Naya (4th) icon chahiye to `AndroidManifest.xml` mein `.Alias3` wala block copy karke `.Alias4` banayen, `ic_logo4` aur `app_name_4` jorein aur `MainActivity.java` mein `ICON_COUNT = 4` karen.
Note: Studio kuch extra files (ic_launcher...) bana sakta hai; unko ignore karen. Hamari `mipmap-anydpi-v26/ic_logoN.xml` files hi use hoti hain.

## 4) APK banne ke BAAD icon / naam badalna
App kholen -> Account -> chhote halke dot par **10 bar tezi se tap** (Admin Panel) -> **15. App Icon & Name (APK)** -> koi icon chunen -> **Set this icon & name**.
Home screen ka icon aur naam dono badal jate hain. Kuch phones par launcher ko refresh hone mein kuch second lagte hain, aur app ek bar band ho sakti hai: home screen se naye icon se dobara kholen.
Sirf wohi 3 icon / naam milte hain jo APK mein daale gaye the (gallery se naya icon APK ke baad nahi ban sakta).

## 5) Web app (design) badalni ho
Naya version aaye to `app/src/main/assets/www` folder ke andar ki files naye version se replace karen (index.html, css, js, assets), phir dobara APK banayen.
App ke andar ka logo / naam pehle jaisa **Admin > 7. Brand** se badalta rehta hai (APK banaye baghair).

## Android ki taraf se kya set hai
- WebView https://appassets.androidplatform.net par app chalata hai (koi extra library nahi) (camera / localStorage / face models browser jaisi kaam karti hain).
- Camera permission (Live Selfie, QR scan), gallery picker, vibrate.
- Receipt / PDF / zip "Save" -> Pictures/Nexora ya Downloads/Nexora; "Share" -> phone ka share menu; PDF preview -> PDF viewer app.
- Phone ka Back button: khuli hui sab se upar wali page band karta hai, kuch khula na ho to app background mein chali jati hai.
- Portrait only, minimum Android 8.0 (API 26).
