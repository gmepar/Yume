import { dreamArtStyle, type DreamAnalysis, type DreamPersona } from '../../../supabase/functions/_shared/analysis';

const demo = {
  en: {
    greetings: {
      zen: 'Good morning. Take your time. Is there anything you remember from your dream?',
      baku: 'Good morning, wanderer. What part of the night is still with you?',
    },
    questions: [
      'How did you feel in that part of the dream?',
      'Was there one image or detail that stayed with you?',
    ],
    fragments: [
      'I walked along the shore under a pale moon. A single red lantern floated out over the water.',
      'I felt curious and calm, like the lantern knew where it was going.',
      'I remember the vermilion light reflecting in the water just before I woke up.',
    ],
    analysis: {
      title: 'The Lantern on the Water',
      summary: 'A red lantern floated across quiet water as you walked under a pale moon. The scene left you calm and curious.',
      emotions: ['calm', 'curious'],
      psychological_analysis: {
        core_theme: 'Letting things unfold',
        interpretation: 'Following a light from the shore might reflect a recent moment of curiosity without pressure to act. The calm in the dream is a good place to start exploring that feeling.',
        reflection_prompt: 'Where in your waking life would it feel good to let something unfold in its own time?',
      },
      folklore_analysis: {
        traditional_meaning: 'In some folk dream books, clear and quiet water is associated with peace. The lantern adds an image of direction in the dark.',
        cultural_note: 'Folk dream interpretations vary by community and treat symbols as possibilities.',
      },
    },
  },
  ka: {
    greetings: {
      zen: 'დილა მშვიდობისა. ნუ იჩქარებ. სიზმრიდან რამე ხომ არ გახსოვს?',
      baku: 'დილა მშვიდობისა, მოგზაურო. რა შემოგრჩა ამ ღამის სიზმრიდან?',
    },
    questions: [
      'სიზმრის ამ ნაწილში რას გრძნობდი?',
      'რომელი სურათი ან წვრილმანი დაგამახსოვრდა ყველაზე მეტად?',
    ],
    fragments: [
      'მკრთალი მთვარის შუქზე ნაპირს მივუყვებოდი. წყალზე ერთი წითელი ფარანი მიცურავდა.',
      'ცნობისმოყვარეობასა და სიმშვიდეს ვგრძნობდი, თითქოს ფარანმა იცოდა, საით მიდიოდა.',
      'გაღვიძებამდე წყალზე არეკლილი წითელი შუქი დამამახსოვრდა.',
    ],
    analysis: {
      title: 'ფარანი წყალზე',
      summary: 'მკრთალი მთვარის შუქზე ნაპირს მიუყვებოდი და ხედავდი, როგორ მიცურავდა წითელი ფარანი წყნარ წყალზე. ამ სანახაობამ სიმშვიდე და ცნობისმოყვარეობა დაგიტოვა.',
      emotions: ['სიმშვიდე', 'ცნობისმოყვარეობა'],
      psychological_analysis: {
        core_theme: 'დროის მიცემა',
        interpretation: 'შორიდან სინათლის ყურება შეიძლება იმ წუთებს გახსენებდეს, როცა რაღაც გაინტერესებს და შეგიძლია აუჩქარებლად დააკვირდე. დაფიქრდი, გაღვიძების შემდეგაც შეგრჩა თუ არა სიზმრის სიმშვიდე.',
        reflection_prompt: 'ცხოვრებაში რისთვის გინდა მეტი დროის მიცემა?',
      },
      folklore_analysis: {
        traditional_meaning: 'ზოგი ხალხური სიზმრის წიგნი სუფთა და წყნარ წყალს სიმშვიდეს უკავშირებს. ფარანი კი სიბნელეში გზის პოვნის სიმბოლოდ შეიძლება წავიკითხოთ.',
        cultural_note: 'სიზმრის სიმბოლოებს სხვადასხვა კუთხეში სხვადასხვაგვარად ხსნიან.',
      },
    },
  },
};

function demoLanguage(language?: string, text?: string) {
  if (/[\u10a0-\u10ff\u1c90-\u1cbf]/u.test(text ?? '')) return 'ka';
  if (/[a-z]/iu.test(text ?? '')) return 'en';
  return language?.toLowerCase().split('-')[0] === 'ka' ? 'ka' : 'en';
}

export function getDreamGreeting(persona: DreamPersona, language?: string) {
  const locale = demoLanguage(language);
  return { message: demo[locale].greetings[persona], language: locale };
}

export function getDemoTranscription(language?: string, turnIndex = 0) {
  const locale = demoLanguage(language);
  return { transcript: demo[locale].fragments[turnIndex] ?? demo[locale].fragments[0] ?? '', language: locale };
}

export function getDemoReply(questionIndex: number, language?: string, text?: string) {
  const locale = demoLanguage(language, text);
  return { message: demo[locale].questions[questionIndex] ?? '', language: locale };
}

const demoSymbols = [
  { pattern: /\b(water|sea|ocean|river)\b|წყალ|წყლ|ზღვ|მდინარ/iu, slug: 'water', biome: 'Ocean' },
  { pattern: /\b(forest|trees|woods)\b|ტყე|ხეებ/iu, slug: 'forest', biome: 'Forest' },
  { pattern: /\b(city|street|buildings)\b|ქალაქ|ქუჩ/iu, slug: 'city', biome: 'City' },
  { pattern: /\b(fly|flying|sky|clouds)\b|ფრენა|ვფრინ|ღრუბ|(?:^|[^\p{L}])ცა(?:ში|ს)?(?=$|[^\p{L}])/iu, slug: 'flying', biome: 'Sky' },
  { pattern: /\b(maze|labyrinth|corridor)\b|ლაბირინთ|დერეფ/iu, slug: 'labyrinth', biome: 'Labyrinth' },
  { pattern: /\b(lantern|lamp)\b|ფარან/iu, slug: 'lantern', biome: 'Void' },
  { pattern: /\b(moon|moonlight)\b|მთვარ/iu, slug: 'moon', biome: 'Sky' },
  { pattern: /\b(tooth|teeth)\b|კბილ/iu, slug: 'teeth', biome: 'Void' },
] as const;

function typedDemoAnalysis(transcript: string, locale: 'en' | 'ka'): DreamAnalysis {
  const notes = transcript.trim().replace(/\s+/gu, ' ');
  const title = notes.match(/[\p{L}\p{N}]+/gu)?.slice(0, 5).join(' ');
  const fragment = notes.split(/[.!?。！？]+/u).find((sentence) => sentence.trim())?.trim().slice(0, 170) ?? notes;
  const matches = demoSymbols.filter(({ pattern }) => pattern.test(notes));
  const text = locale === 'ka' ? {
    title: 'სიზმრის ფრაგმენტი',
    summary: `ჩანაწერში შემორჩა ფრაგმენტი: „${fragment}“. დაფიქრდი, რა გახსენდება ამ ფრაგმენტის წაკითხვისას.`,
    theme: 'სიზმრის გახსენება',
    reflection: 'შენი ჩანაწერი სიზმრის იმ ნაწილს ინახავს, რომელიც გაღვიძებისას გახსოვდა. დაფიქრდი, რომელი დეტალი იწვევს შენში ყველაზე მძაფრ გრძნობას.',
    question: 'რა გრძნობა დაგრჩა ამ სიზმრის შემდეგ?',
    folklore: 'ხალხურ სიზმრის წიგნებში ერთი და იგივე სიმბოლო ზოგჯერ რამდენიმე მნიშვნელობას ატარებს.',
    note: 'სიზმრის სიმბოლოების მნიშვნელობა ადგილობრივ გადმოცემებზეა დამოკიდებული.',
  } : {
    title: 'A Dream Fragment',
    summary: `You noted a fragment: “${fragment}”. Revisit it to see which details stay with you.`,
    theme: 'Dream recall',
    reflection: 'Your notes hold the details you remembered on waking. Notice whether any image carries a strong feeling when you read them again.',
    question: 'What feeling stayed with you after this dream?',
    folklore: 'In folk dream books, a single image can carry several meanings depending on the setting.',
    note: 'Dream-book associations vary across communities.',
  };
  return {
    detected_language: locale,
    title: title || text.title,
    summary: text.summary,
    emotions: [],
    symbols: matches.map(({ slug }) => slug),
    mood_score: 5,
    map_biome: matches[0]?.biome ?? 'Void',
    psychological_analysis: { core_theme: text.theme, interpretation: text.reflection, reflection_prompt: text.question },
    folklore_analysis: { omen_type: 'Neutral', traditional_meaning: text.folklore, cultural_note: text.note },
    art_prompt: `${dreamArtStyle}. Render a quiet dream scene ${matches.length ? `with these motifs: ${matches.map(({ slug }) => slug).join(', ')}` : 'with abstract charcoal brushwork'}.`,
  };
}

export function getDemoAnalysis(transcript: string, language?: string): DreamAnalysis {
  const locale = demoLanguage(language, transcript);
  if (!demo[locale].fragments.some((fragment) => transcript.includes(fragment))) {
    return typedDemoAnalysis(transcript, locale);
  }
  const sample = demo[locale].analysis;
  return {
    detected_language: locale,
    title: sample.title,
    summary: sample.summary,
    mood_score: 8,
    emotions: sample.emotions,
    symbols: ['water', 'lantern', 'moon'],
    map_biome: 'Ocean',
    psychological_analysis: sample.psychological_analysis,
    folklore_analysis: { omen_type: 'Positive', ...sample.folklore_analysis },
    art_prompt: `${dreamArtStyle}. An unlit shoreline under a pale moon, with a red paper lantern floating out over still water.`,
  };
}
