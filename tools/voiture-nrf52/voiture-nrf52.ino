// Relais Bluetooth -> télécommande Exost.
// Carte : nice!nano v2 (nRF52840, chargeur Adafruit, SoftDevice S140 6.1.1).
// IDE : paquet « Adafruit nRF52 », carte « Nordic nRF52840 DK » : avec elle, le numéro
// de broche Arduino est le numéro GPIO (17 = P0.17, soit « 017 » gravé sur la carte).
// NE PAS téléverser avec une carte Seeed XIAO sélectionnée : SoftDevice différent.
// La PWA écrit 2 octets signés [gauche, droite], de -100 à 100.
#include <bluefruit.h>

// ordre : gauche avant, gauche arrière, droite avant, droite arrière
const int PINS[4] = {17, 20, 22, 24};  // pastilles 017, 020, 022, 024

// Les boutons sont tout ou rien : la vitesse est simulée par des appuis longs, séparés
// par une pause d'autant plus courte qu'on va vite.
// shortcut: réglé à l'essai, limité par la télécommande ; vraie vitesse = pilote de moteurs.
const int APPUI_MS = 160;     // durée de chaque appui ; à 100, la voiture n'avance presque pas
const int PAUSE_MAX_MS = 120;  // pause à la plus petite vitesse
const int PAUSE_MIN_MS = 50;  // pause juste avant le maximum ; aucune pause à fond

// Mêmes identifiants que dans la PWA (js/voiture.js), écrits à l'envers (octet faible d'abord) :
// 7b1e0001-5c2a-4f6e-9d3b-2a8c4e6f1a90 et 7b1e0002-...
const uint8_t UUID_SERVICE[16] = {0x90, 0x1a, 0x6f, 0x4e, 0x8c, 0x2a, 0x3b, 0x9d,
                                  0x6e, 0x4f, 0x2a, 0x5c, 0x01, 0x00, 0x1e, 0x7b};
const uint8_t UUID_ORDRE[16]   = {0x90, 0x1a, 0x6f, 0x4e, 0x8c, 0x2a, 0x3b, 0x9d,
                                  0x6e, 0x4f, 0x2a, 0x5c, 0x02, 0x00, 0x1e, 0x7b};

BLEService service(UUID_SERVICE);
BLECharacteristic caracOrdre(UUID_ORDRE);

// volatile : écrits par la tâche Bluetooth, lus par loop()
volatile unsigned long dernierOrdre = 0;
volatile int gauche = 0, droite = 0;  // -100 (arrière à fond) .. 100 (avant à fond)

// Journal : visible dans l'IDE Arduino, Outils > Moniteur série, à 115200 bauds.
void decrire(const char* cote, int v) {
  if (v == 0) Serial.printf("%s arret", cote);
  else Serial.printf("%s %s %d %%", cote, v > 0 ? "avant" : "arriere", abs(v));
}

void recu(uint16_t, BLECharacteristic*, uint8_t* data, uint16_t len) {
  if (len < 2) {
    Serial.printf("Ordre ignore : %d octet(s) au lieu de 2\n", len);
    return;
  }
  int g = constrain((int8_t)data[0], -100, 100);
  int d = constrain((int8_t)data[1], -100, 100);
  // Seulement quand l'ordre change : la PWA renvoie la même valeur 10 fois par seconde.
  if (g != gauche || d != droite) {
    decrire("Roues gauches :", g);
    decrire(" | roues droites :", d);
    Serial.println();
  }
  gauche = g;
  droite = d;
  dernierOrdre = millis();
}

const int LED_BLEUE = 15;  // allumée = baladeur connecté
const int SORTIE_VCC = 13;  // pastille VCC (3,3 V), non utilisée : LOW = coupée (nice!nano v2)

void connecte(uint16_t) {
  digitalWrite(LED_BLEUE, HIGH);
  Serial.println("Bluetooth : connecte");
}
void deconnecte(uint16_t, uint8_t raison) {
  gauche = droite = 0;
  digitalWrite(LED_BLEUE, LOW);
  Serial.printf("Bluetooth : deconnecte (code 0x%02X)\n", raison);
}

// Fils directs sur les boutons : appuyé = broche tirée à la masse, relâché = broche ouverte.
// S0D1 = « drain ouvert » : à HIGH la broche est débranchée, elle n'envoie jamais de 3,3 V
// vers la télécommande. Réécrit à chaque passage de loop().
void contact(int pin, bool appuye) {
  digitalWrite(pin, appuye ? LOW : HIGH);
  pinMode(pin, OUTPUT_S0D1);
}

// debut : heure du début de l'appui en cours, une par côté
void cote(int pinAvant, int pinArriere, int vitesse, unsigned long& debut) {
  unsigned long t = millis();
  // La PWA n'envoie rien entre 0 et 15 % ; à 100 %, l'appui est continu.
  unsigned long pause = abs(vitesse) >= 100 ? 0
                        : map(max(abs(vitesse), 15), 15, 100, PAUSE_MAX_MS, PAUSE_MIN_MS);
  // À l'arrêt, on repart de zéro : le prochain départ commence tout de suite par un appui.
  if (vitesse == 0 || t - debut >= APPUI_MS + pause) debut = t;
  bool actif = t - debut < APPUI_MS;
  contact(pinAvant, actif && vitesse > 0);
  contact(pinArriere, actif && vitesse < 0);
}

void setup() {
  for (int pin : PINS) contact(pin, false);

  // Le réglage « DK » prend P0.14 et P0.16 pour des LED, or la nice!nano les relie à RESET :
  // on les lâche, et on empêche la bibliothèque de faire clignoter P0.14.
  pinMode(14, INPUT);
  pinMode(16, INPUT);
  Bluefruit.autoConnLed(false);
  digitalWrite(LED_BLEUE, LOW);
  digitalWrite(SORTIE_VCC, LOW);

  Serial.begin(115200);

  Bluefruit.begin();
  Bluefruit.setName("Voiture");
  Bluefruit.Periph.setConnectCallback(connecte);
  Bluefruit.Periph.setDisconnectCallback(deconnecte);

  service.begin();
  caracOrdre.setProperties(CHR_PROPS_WRITE | CHR_PROPS_WRITE_WO_RESP);
  caracOrdre.setPermission(SECMODE_OPEN, SECMODE_OPEN);
  caracOrdre.setMaxLen(2);
  caracOrdre.setWriteCallback(recu);
  caracOrdre.begin();

  Bluefruit.Advertising.addFlags(BLE_GAP_ADV_FLAGS_LE_ONLY_GENERAL_DISC_MODE);
  Bluefruit.Advertising.addService(service);
  Bluefruit.ScanResponse.addName();
  // Sans ça, la carte devient introuvable après la première déconnexion.
  Bluefruit.Advertising.restartOnDisconnect(true);
  // Unité : 0,625 ms. Toutes les 20 ms pendant 30 s (démarrage ou déconnexion), puis une fois
  // par seconde pour la batterie : la voiture met alors quelques secondes à être trouvée.
  Bluefruit.Advertising.setInterval(32, 1600);
  Bluefruit.Advertising.start(0);  // 0 = annonce sans limite de durée
}

void loop() {
  // À chaque ouverture du moniteur série : la date prouve quelle version est sur la carte.
  static bool moniteurOuvert = false;
  bool ouvert = Serial;
  if (ouvert && !moniteurOuvert) Serial.println("Voiture prete, programme du " __DATE__ " " __TIME__);
  moniteurOuvert = ouvert;

  // Sécurité : baladeur hors de portée ou écran quitté -> la voiture s'arrête.
  // Lu avant millis() : un ordre arrivé entre les deux donnerait un faux arrêt.
  unsigned long dernier = dernierOrdre;
  if (millis() - dernier > 500 && (gauche || droite)) {
    Serial.println("Arret de securite : plus d'ordre depuis 500 ms");
    gauche = droite = 0;
  }
  static unsigned long debutGauche = 0, debutDroite = 0;
  int g = gauche, d = droite;
  // Virage doux : si les côtés s'opposent, seul le plus fort pousse (à égalité, celui qui
  // avance). Direction à fond (100 et -100) : les deux, la voiture pivote sur place.
  if (g * d < 0 && !(abs(g) == 100 && abs(d) == 100)) {
    if (abs(g) > abs(d) || (abs(g) == abs(d) && g > 0)) d = 0;
    else g = 0;
  }
  cote(PINS[0], PINS[1], g, debutGauche);
  cote(PINS[2], PINS[3], d, debutDroite);
  // Le processeur dort entre deux passages : longtemps si personne ne joue, pour la batterie.
  delay(Bluefruit.connected() ? 2 : 100);
}
