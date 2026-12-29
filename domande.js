// ============================================================
//  DOMANDE DEL GIOCO
//  Ogni sezione è una carta nella schermata iniziale.
//  Per aggiungere una domanda: una riga tra virgolette + virgola.
//  Le domande qui sotto sono ESEMPI, da sostituire.
// ============================================================
window.NOME_GIOCO = "Lampo";
window.SECONDI = 15;

window.SEZIONI = [
  {
    id: "classiche",
    titolo: ["Le", "Classiche"],
    colori: ["#ff7a00", "#ff0a3c"],
    domande: [
      "Qualcosa che trovi in cucina",
      "Un animale",
      "Una città italiana",
      "Qualcosa che metti in valigia",
      "Un mestiere",
      "Qualcosa di rotondo",
    ],
  },
  {
    id: "su-di-noi",
    titolo: ["Tutto", "Su di noi"],
    colori: ["#00b2ff", "#0066ff"],
    domande: [
      "Il nome di un amico in comune",
      "Un posto dove siamo stati insieme",
      "Un aggettivo per chi è alla tua destra",
      "Qualcosa che ci fa sempre ridere",
      "Un regalo che faresti a qualcuno qui",
    ],
  },
  {
    id: "senza-filtri",
    titolo: ["Serata", "Senza filtri"],
    colori: ["#ff3fa4", "#e0006c"],
    domande: [
      "Una scusa per non uscire",
      "Qualcosa che non diresti mai ai tuoi",
      "Un motivo per bloccare qualcuno",
      "Qualcosa che fai solo quando sei da solo",
      "La cosa peggiore da dire al primo appuntamento",
    ],
  },
];
