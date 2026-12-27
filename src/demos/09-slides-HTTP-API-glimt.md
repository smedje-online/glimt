# Programmering · Session 9

## HTTP og API'er

Fra lokale JSON-data til eksterne webservices

**SOC-case · Junioranalytiker, del 2**

~~~notes
Underviser-note: Del 1 af dagen, 08:30–09:30. Teori og fælles dialog. Demonstration og live coding følger i del 2–5.
~~~

---

## Dagens program

| Blok | Emne |
|:---:|---|
| 1 | Opsamling på JSON. Introduktion til HTTP, API'er og requests/responses |
| 2 | Demonstration af HTTP-requests og JSON med Bruno |
| 3 | Live coding: API-kald med Python `requests` |
| 4 | Videreudvikling af SOC IP Lookup med brugerinput og databehandling |
| 5 | Simpel fejlhåndtering, test og fælles opsamling |

~~~notes
Underviser-note: Formålet er overblik, ikke at kunne kode en API-klient efter denne time.
~~~

---

# Fra session 8: Hvad ved vi allerede?

```json
{
  "ip": "192.0.2.15",
  "event": "failed_login",
  "attempts": 5
}
```

- JSON bruges til at repræsentere og udveksle data.
- Objekter i JSON ligner **Python dictionaries**.
- Data har **keys** og **values**.

~~~notes
Underviser-note: Spørg: Hvad betyder ip, event og attempts? IP-adressen er en dokumentationsadresse, ikke en konkret hændelse. Få dem til at identificere keys og values.
~~~

---

# Samme oplysninger i Python

```python
log_event = {
    "ip": "192.0.2.15",
    "event": "failed_login",
    "attempts": 5
}

print(log_event["ip"])
print(log_event["attempts"])
```

**Spørgsmål:** Hvad kommer der på skærmen?

~~~notes
Underviser-note: Repetition uden loganalyse. Lad først de studerende svare mundtligt, og gennemgå derefter udtrykkene.
~~~

---


# Hvad hvis data ligger på en anden server?

Vi kan ikke altid nøjes med at læse en lokal fil.

**Vores program må spørge et andet system.**

~~~notes
Underviser-note: Bro mellem session 8 og 9. Giv et hverdagsbillede: browseren kontakter en webserver.
~~~

---

# SOC-casen fortsætter

> I er junioranalytikere i et SOC. I har en IP-adresse fra en hændelse og vil hente **supplerende oplysninger** fra en ekstern tjeneste.

I dag skal vi forstå, hvordan et program kan:

1. sende en forespørgsel til en webservice
2. modtage et svar
3. finde oplysninger i svarets JSON-data

**Vi bygger et lille læringsværktøj – ikke et færdigt SOC-system.**

~~~notes
Underviser-note: IP-oplysninger kan give kontekst, men ikke i sig selv afgøre, om aktivitet er ondsindet. Undgå analysekravene fra session 8.
~~~

---

# HTTP – hvordan systemerne taler sammen

**HTTP** = Hypertext Transfer Protocol

- En protokol for kommunikation mellem klient og server.
- Klienten sender en **request**.
- Serveren returnerer en **response**.
- Browsere og mange webservices bruger HTTP.

**HTTPS** = HTTP beskyttet med TLS.

~~~notes
Underviser-note: Hold dig til overblikket. Ingen gennemgang af TCP, TLS-handshake eller HTTP-versioner.
~~~

---

# Hvad er et API?

**API** = Application Programming Interface

Et API er en **grænseflade**, som software kan benytte til at få adgang til data eller funktioner.

- Et **web-API** kan tilgås via HTTP.
- Det har typisk en eller flere adresser (**endpoints**).
- Svaret indeholder ofte **JSON**.

**HTTP er protokollen. API'et beskriver adgangen til tjenesten.**

~~~notes
Underviser-note: Spørg: Hvad er forskellen på en kommunikationsprotokol og en grænseflade? Der er API'er, som ikke benytter HTTP.
~~~

---

# Request → Response


**PYTHON-PROGRAM (klient)**

⬇️   `GET /8.8.8.8`   **HTTP request**

**WEBSERVICE (server)**

⬆️   `200 OK` + JSON   **HTTP response**


Vi spørger – serveren svarer.

~~~notes
Underviser-note: Tegn eventuelt de to kasser på tavlen. Requesten indeholder en metode og en sti; svaret kan indeholde status og data. GET-stien er illustrativ for vores case.
~~~

---

# Tre begreber at kende

| Begreb | Betydning |
|---|---|
| **Endpoint** | URL til en bestemt ressource eller funktion |
| **Method** | Hvilken type handling vi beder om |
| **Response** | Serverens svar på vores request |

I dag bruger vi kun metoden **GET**: Hent oplysninger.

Andre metoder findes, men dem gemmer vi til senere.

~~~notes
Underviser-note: Du kan nævne POST, PUT og DELETE med én sætning, men de er ikke dagens pensum i praksis.
~~~

---

# Et HTTP-response har flere dele

```text
HTTP/1.1 200 OK
Content-Type: application/json

{"ip":"8.8.8.8","country":"United States"}
```

- **Statuskode:** Hvordan gik anmodningen?
- **Headers:** Information om svaret.
- **Body:** Selve indholdet – her JSON.

*Eksemplet er forenklet og illustrativt.*

~~~notes
Underviser-note: Det er ikke et faktisk opsnappet HTTP-response. Fokusér på statuskode, Content-Type og body.
~~~

---

# Fire nyttige HTTP-statuskoder

| Kode | Betydning |
|---|---|
| **200** | OK – anmodningen lykkedes |
| **400** | Bad Request – anmodningen er ugyldig |
| **404** | Not Found – ressourcen blev ikke fundet |
| **500** | Internal Server Error – fejl hos serveren |

**Pointen:** Vi skal ikke bare gå ud fra, at et request lykkes.

~~~notes
Underviser-note: Koderne behøver ikke læres udenad. Bemærk at et API også kan signalere fejl i JSON-body selv ved HTTP 200.
~~~

---

# Vi kender allerede dataformatet

Et web-API kan eksempelvis svare med:

```json
{
  "ip": "8.8.8.8",
  "country": "United States",
  "organization": "Google"
}
```

**Hvad vil vi gerne udskrive fra disse data?**

*Illustrativt eksempel – feltnavne varierer mellem API'er.*

~~~notes
Underviser-note: Spørg efter land, IP og organisation. Forklar at et rigtigt API kan returnere mange flere felter.
~~~

---

# JSON-tekst bliver til Python-data

```python
import json

response_text = '''{
  "ip": "8.8.8.8",
  "country": "United States"
}'''

data = json.loads(response_text)
print(data["country"])
```

**`json.loads()`** omsætter JSON-tekst til Python-data.

~~~notes
Underviser-note: Husk: json.loads modtager en streng. JSON-objektet bliver her et dictionary. Undlad at introducere fuld parsing af komplicerede nested strukturer.
~~~

---

# Hvordan hænger det hele sammen?

**HTTP GET** → **Response** → **JSON** → **Dictionary** → **Output**

1. Python spørger en server.
2. Serveren svarer med JSON.
3. Python omsætter JSON til et dictionary.
4. Programmet finder og viser en værdi.

**Det sidste trin kender vi allerede fra session 8.**

~~~notes
Underviser-note: Dagens vigtigste sammenhæng. Stil spørgsmål: Hvilket trin er nyt i forhold til tidligere?
~~~

---

# Et første kig på Python `requests`

```python
import requests

url = "https://ipwho.is/8.8.8.8"
response = requests.get(url, timeout=10)

print(response.status_code)
print(response.text)
```

- `get()` sender en HTTP GET-request.
- `status_code` fortæller, hvordan den gik.
- `text` viser svarets indhold som tekst.

~~~notes
Underviser-note: Kun appetitvækker – gennemgå og kør koden i del 3. requests er et tredjepartsbibliotek og skal være installeret. Kontrollér tjenestens aktuelle betingelser og svar inden undervisningen.
~~~

---

# Dagens SOC-opgave

Vi vil bygge et enkelt **IP-opslagsprogram**, der kan:

1. hente oplysninger om én IP-adresse
2. modtage et HTTP-response
3. læse JSON-data
4. udskrive udvalgte felter

**Ekstra senere:** Brugerinput og simpel fejlhåndtering.

~~~notes
Underviser-note: Understreg at logfil-parsing, mange IP'er, autentificering og avanceret trusselsvurdering ikke er obligatoriske i dag.
~~~

---


# Hvad kan vi nu?

- Forklare **request og response**.
- Skelne mellem **HTTP** og **API**.
- Genkende **statuskode og JSON** i et svar.
- Forstå, hvordan JSON hænger sammen med **Python dictionaries**.

**Efter pausen prøver vi det i praksis.**

~~~notes
Underviser-note: Afrund og spørg om der er ét begreb, de gerne vil have gentaget. Pause 09:30–09:45.
~~~

---


# Blok 2 – HTTP-requests med Bruno

### Demonstration og guidede øvelser

- Vi sender GET-requests med Bruno
- Vi undersøger HTTP-responses og JSON-data
- I afprøver selv API-kald til IPWho.is

**Handout:** `Handout_Bruno.pdf`

---

# Opsamling · Blok 2

### Hvad har vi lært om HTTP og API'er?

1. Hvad er forskellen på et HTTP-request og et response?
2. Hvad fortæller HTTP-statuskoden os?
3. Hvordan finder vi oplysninger i et JSON-response?
4. Hvad er forskellen på HTTP-status `200` og API'ets `success`-felt?

~~~notes
Underviser-note: Lad de studerende forklare med udgangspunkt
i det, de netop har afprøvet i Bruno.
~~~

---


# Blok 3 – API-kald med Python

### Live coding og guidede øvelser

- Vi genskaber API-kaldet fra Bruno i Python
- Vi bruger `requests` og arbejder med JSON-responses
- I skriver og afprøver jeres første SOC IP Lookup

**Handout:** `Handout_Python_Requests.pdf`

---

# Opsamling · Blok 3

### Fra Bruno til Python

1. Hvad gør `requests.get()`?
2. Hvad indeholder variablen `response`?
3. Hvad sker der, når vi kalder `response.json()`?
4. Hvordan får vi fat i en bestemt værdi i de returnerede data?

~~~notes
Underviser-note: Vis eventuelt Python-programmet på skærmen,
og lad de studerende forklare de enkelte linjer.
~~~

---


# Blok 4 – Videreudvikling af SOC IP Lookup

### Demonstration og selvstændigt arbejde

- Vi tilføjer brugerinput til programmet
- Vi udvælger og præsenterer oplysninger
- I tester programmet med forskellige IP-adresser

**Handout:** `Handout_Brugerinput.pdf`

---

# Opsamling · Blok 4

### Fra eksempel til anvendeligt program

1. Hvordan får vi brugerens IP-adresse ind i programmet?
2. Hvordan anvender vi adressen i vores API-kald?
3. Hvorfor udskriver vi kun udvalgte oplysninger?
4. Hvad sker der, hvis vi indtaster en privat IP-adresse?

~~~notes
Underviser-note: Det sidste spørgsmål leder direkte
videre til fejlhåndtering i blok 5.
~~~

---


# Blok 5 – Fejlhåndtering og test

### Live coding, øvelser og opsamling

- Vi undersøger mislykkede API-opslag
- I tilføjer simpel fejlhåndtering med `if/else`
- Vi tester programmet og samler op på dagen

**Handout:** `Handout_Fejlhaandtering.pdf`

---


# Session 9 · Dagens opsamling

## Fra JSON til et lille SOC-værktøj

**HTTP → API → JSON → Python → brugbare oplysninger**

~~~notes
Underviser-note: Brug sliden til at samle hele dagen. Lad gerne de studerende forklare kæden med egne ord, før du uddyber.
~~~

---

# Hvad har vi arbejdet med i dag?

1. **HTTP og API'er:** Hvordan klient og server kommunikerer.
2. **Bruno:** Send et GET-request og undersøg svaret.
3. **Python `requests`:** Udfør det samme request fra kode.
4. **JSON og dictionaries:** Udtræk IP, land og organisation.
5. **Brugerinput og fejlhåndtering:** Gør programmet mere anvendeligt.

**Én gennemgående opgave:** SOC IP Lookup.

~~~notes
Underviser-note: Peg på, at de ikke har lært fem separate værktøjer, men har udvidet samme løsning i små trin. Bed evt. om én konkret ting, de selv ændrede i programmet.
~~~

---

# Tre ting at tage med hjem

- Et **HTTP-svar** er mere end JSON: statuskode og headers fortæller også noget.
- JSON-data bliver til kendte **Python-datastrukturer**, når vi bruger `response.json()`.
- Et vellykket HTTP-request betyder **ikke nødvendigvis**, at API-opslaget lykkedes.

**I praksis:** Kontroller data, før programmet anvender dem.

~~~notes
Underviser-note: Vend tilbage til forskellen mellem HTTP-status og API'ets success-felt. Fremhæv, at IP-geolokation giver kontekst, ikke bevis for at en IP-adresse er ondsindet.
~~~

---

# Kan du forklare dit program?

- Hvor sendes requestet hen?
- Hvor i koden læses JSON-responsen?
- Hvordan får du fat i **organisationen**?
- Hvad sker der, hvis IP-adressen er privat eller ugyldig?

**Målet er ikke flest mulige linjer kode – men at forstå det, der virker.**

~~~notes
Underviser-note: Kort mundtlig exit-øvelse. Lad de studerende pege på de relevante linjer i deres eksisterende program. Det er helt fint, hvis enkelte stadig mangler fejlhåndteringen.
~~~

---


# Næste gang · Introduktion til databaser

## Fra at hente data til at gemme og finde dem igen

- Hvad er forskellen på en **fil** og en **database**?
- Hvordan kan vi hente data med **SQL**?
- Hvordan kan **Python** arbejde med en database?

**Spørgsmålet fra SOC'et:** Hvad gør vi med oplysningerne, når programmet er lukket?

~~~notes
Underviser-note: Teaser for session 10 ifølge den planlagte progression: grundlæggende databaser, enkle SQL-operationer og forbindelsen til Python. Ingen SQL-demonstration nødvendig her.
~~~
