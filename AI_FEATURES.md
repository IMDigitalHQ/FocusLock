# AI-Enhanced Speech Recognition

Focus Lock gebruikt nu geavanceerde **lokale AI modellen** voor slimme spraakherkenning en taakbeheer.

## Overzicht

De AI-engine draait **volledig lokaal** in je browser - geen externe API's, geen cloud services, volledige privacy.

### Kernfunctionaliteit

1. **Whisper Speech Recognition** (via Transformers.js)
   - Nauwkeurige spraak-naar-tekst transcriptie
   - Ondersteunt Nederlands en Engels
   - ~75MB model (wordt gecached na eerste download)

2. **Intelligente Task Parsing**
   - Begrijpt natuurlijke taal zonder strikte commando's
   - Detecteert automatisch:
     - Taaknaam
     - Duur (minuten/uren)
     - Subtaken
     - Prioriteit (laag/normaal/hoog)
     - Tags (via #hashtags)

3. **Context-Aware Suggestions**
   - Leert van je taakgeschiedenis
   - Tijd-gebaseerde suggesties (ochtend/middag/avond)
   - Detecteert terugkerende taken
   - Slimme standaardwaarden

## Hoe het werkt

### Architectuur

```
User Speech
    ↓
Web Speech API (real-time preview)
    ↓
[Optional: Whisper transcription for higher accuracy]
    ↓
AI Parser (multi-layer intelligence)
    ├─ Intent Classification
    ├─ Entity Extraction
    ├─ Context Enhancement
    └─ Validation & Scoring
    ↓
Structured Task Object
```

### AI Parser Lagen

#### Layer 1: Intent Classification
Bepaalt wat de gebruiker wil doen:
- `add_task` - Een nieuwe taak toevoegen
- `query` - Een vraag stellen
- `command` - Een actie uitvoeren
- `unknown` - Onbekend

#### Layer 2: Entity Extraction
Haalt belangrijke informatie uit de tekst:
```typescript
Invoer: "Voeg code review toe voor 45 minuten met subtaken frontend en backend"

Entities:
  - taskTitle: "code review"
  - duration: 45
  - subtasks: ["frontend", "backend"]
```

#### Layer 3: Context Enhancement
Verbetert met gebruikerscontext:
- Vult standaard duurtijd in (gebaseerd op historie)
- Stelt vergelijkbare taken voor
- Past aan op basis van tijdstip van de dag

#### Layer 4: Validation & Confidence Scoring
Valideert en berekent betrouwbaarheid:
- Controleert of het een geldige taaknaam is
- Detecteert hele zinnen (geen taken)
- Geeft confidence score (0-1)

## Gebruik

### Basis Spraakcommando's

**Expliciet:**
```
"Voeg een taak toe genaamd voetballen"
"Maak een taak code review voor 45 minuten"
"Nieuwe taak rapportage schrijven"
```

**Impliciet (AI begrijpt context):**
```
"Email afhandelen" → Taak: "Email afhandelen", 25 min
"Code review 30 minuten" → Taak: "Code review", 30 min
"Planning volgende week voor 1 uur" → Taak: "Planning volgende week", 60 min
```

### Geavanceerde Features

**Subtaken:**
```
"Taak website bouwen met subtaken design, development en testing"
→ Taak: "website bouwen"
→ Subtaken: ["design", "development", "testing"]
```

**Prioriteit:**
```
"Urgent bug fixen" → Hoge prioriteit
"Lage prioriteit documentatie schrijven" → Lage prioriteit
```

**Tags:**
```
"Code review #frontend #urgent" → Tags: ["frontend", "urgent"]
```

## Performance

### Model Sizes
- **Whisper-tiny**: ~75MB (gebruikt door default)
- **NLP Tokenizer**: ~10MB

**Eerste keer:**
- Download: 1-2 minuten (afhankelijk van internet)
- Models worden gecached in browser

**Daarna:**
- Instant load (uit cache)
- Parsing: <100ms

### Optimalisaties

1. **Lazy Loading**: Models laden alleen bij eerste gebruik
2. **Browser Caching**: Models blijven in IndexedDB
3. **Quantization**: Kleinere model bestanden
4. **Progressive Enhancement**: Werkt zonder AI (legacy fallback)

## Privacy & Security

✅ **Volledig lokaal** - Geen data verlaat je browser
✅ **Geen telemetrie** - Geen tracking of analytics
✅ **Offline-first** - Werkt zonder internet (na eerste download)
✅ **Open source** - Transparante AI modellen van Hugging Face

## Browser Ondersteuning

### Web Speech API (basis functionaliteit)
- ✅ Chrome/Edge (beste ondersteuning)
- ✅ Safari (iOS/macOS)
- ⚠️ Firefox (beperkt)

### Transformers.js AI (geavanceerde functionaliteit)
- ✅ Chrome 113+ (WebGPU support)
- ✅ Edge 113+
- ✅ Safari 16.4+
- ⚠️ Firefox 115+ (langzamer, geen WebGPU)

## Troubleshooting

### AI modellen laden niet
**Probleem**: "AI models not loaded" melding
**Oplossing**:
1. Check je internetverbinding
2. Wacht 1-2 minuten voor eerste download
3. Controleer browser console voor errors
4. Schakel AI mode uit (klik op ⚡ icoon) om legacy mode te gebruiken

### Spraakherkenning werkt niet
**Probleem**: Microfoon werkt niet
**Oplossing**:
1. Sta microfoon toegang toe in browser settings
2. Gebruik HTTPS (vereist voor microfoon toegang)
3. Test in Chrome/Edge voor beste ondersteuning

### Performance problemen
**Probleem**: Parsing duurt lang
**Oplossing**:
1. Schakel over naar legacy mode (⚡ icoon)
2. Close andere tabs voor meer geheugen
3. Upgrade naar nieuwere browser versie

## Technische Details

### Dependencies
```json
{
  "@huggingface/transformers": "^3.1.0"
}
```

### Files
```
lib/
  ├── aiEngine.ts          # Core AI model management
  ├── voiceAssistant.ts    # Speech recognition + parsing
  └── smartSuggestions.ts  # Context-aware suggestions

components/ui/
  └── VoiceAssistant.tsx   # UI component
```

### API

```typescript
// Initialize AI
import { initializeAI, isAIReady } from './lib/voiceAssistant';

await initializeAI();
console.log(isAIReady()); // true

// Parse with AI
import { parseVoiceCommandAI } from './lib/voiceAssistant';

const result = await parseVoiceCommandAI("Code review voor 30 minuten");
console.log(result);
// {
//   action: 'add_task',
//   taskTitle: 'Code review',
//   duration: 30,
//   confidence: 0.95
// }

// Get smart suggestions
import { getQuickActions, generateSuggestions } from './lib/smartSuggestions';

const suggestions = getQuickActions();
// Returns array of common task suggestions
```

## Toekomstige Verbeteringen

**Hoge Prioriteit:**
- [ ] WebGPU acceleratie voor snellere inferentie
- [ ] Custom model fine-tuning op gebruikersdata
- [ ] Voice activity detection (automatisch starten)
- [ ] Multi-taak parsing ("Voeg 3 taken toe: X, Y en Z")

**Medium Prioriteit:**
- [ ] Emoji detectie in spraak ("Voeg taak toe 🎯")
- [ ] Tijdstip parsing ("Taak morgen om 3 uur")
- [ ] Herhalende taken ("Elke maandag ochtend")

**Lage Prioriteit:**
- [ ] Dialect ondersteuning (Vlaams, Surinaams, etc.)
- [ ] Meerdere talen tegelijk (code-switching)
- [ ] Sentiment analyse voor prioriteit

## Credits

**AI Models:**
- [Whisper](https://github.com/openai/whisper) by OpenAI (via Transformers.js)
- [BERT Multilingual](https://github.com/google-research/bert) by Google

**Libraries:**
- [Transformers.js](https://github.com/xenova/transformers.js) by Xenova
- [Web Speech API](https://developer.mozilla.org/en-US/docs/Web/API/Web_Speech_API)

---

**Built with ❤️ for privacy-conscious power users**
