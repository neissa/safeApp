package io.github.neissa.twa;

import android.app.Activity;
import android.app.role.RoleManager;
import android.content.Intent;
import android.os.Build;
import android.os.Bundle;
import android.provider.Settings;

/**
 * Choix de l'écran d'accueil de « Mon coin ».
 *
 * Android 10 et plus ne propose jamais de lui-même de changer d'écran d'accueil : il faut fouiller
 * les réglages. Cette activité sans interface est ouverte depuis le menu parent de l'appli web, par
 * le lien moncoin://accueil. Elle demande à Android de faire de « Mon coin » l'écran d'accueil
 * (demande système « Choisir Mon coin comme appli d'accueil »). Si la demande n'est pas disponible,
 * ou si rien ne s'affiche, elle ouvre le réglage « Appli d'accueil » à la place.
 *
 * Le thème translucide est déclaré dans le manifeste (tools/apk-launcher.sh), donc rien ne s'affiche.
 * Compilée et ajoutée à l'APK par tools/apk-launcher.sh.
 */
public class ChoixAccueilActivity extends Activity {
    private static final int CODE_DEMANDE = 1;

    @Override
    protected void onCreate(Bundle etat) {
        super.onCreate(etat);
        if (Build.VERSION.SDK_INT >= 29) {
            RoleManager rm = getSystemService(RoleManager.class);
            if (rm != null && rm.isRoleAvailable(RoleManager.ROLE_HOME) && !rm.isRoleHeld(RoleManager.ROLE_HOME)) {
                startActivityForResult(rm.createRequestRoleIntent(RoleManager.ROLE_HOME), CODE_DEMANDE);
                return;
            }
        }
        // Rôle déjà tenu, ou Android plus ancien : on ouvre les réglages
        ouvrirReglages();
        finish();
    }

    @Override
    protected void onActivityResult(int code, int resultat, Intent data) {
        super.onActivityResult(code, resultat, data);
        if (resultat != RESULT_OK) {
            // Certains téléphones refusent la demande sans rien afficher : on propose les réglages
            ouvrirReglages();
        }
        finish();
    }

    private void ouvrirReglages() {
        try {
            startActivity(new Intent(Settings.ACTION_HOME_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
        } catch (RuntimeException e) {
            try {
                startActivity(new Intent(Settings.ACTION_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
            } catch (RuntimeException e2) {
                // Aucun réglage ouvrable : rien à faire
            }
        }
    }
}
