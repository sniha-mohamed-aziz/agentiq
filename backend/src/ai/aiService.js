import Groq from 'groq-sdk';
import dotenv from 'dotenv';
dotenv.config();

let groqClient = null;
const getGroq = () => {
  if (!groqClient && process.env.GROQ_API_KEY) groqClient = new Groq({ apiKey: process.env.GROQ_API_KEY });
  return groqClient;
};

function textSimilarity(query, text) {
  const qw = query.toLowerCase().split(/\s+/);
  const tw = text.toLowerCase().split(/\s+/);
  const m = qw.filter(w => w.length > 3 && tw.some(t => t.includes(w)));
  return m.length / Math.max(qw.length, 1);
}

export function searchKB(query, kbEntries) {
  return kbEntries
    .map(e => ({ ...e, score: textSimilarity(query, e.content + ' ' + e.title) }))
    .filter(e => e.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3);
}

export async function detectLanguage(text) {
  if (/[\u0600-\u06FF]/.test(text)) return 'ar';
  const fr = ['bonjour','merci','problème','votre','nous','vous','est','une','les','des','mon','ma','je','il','elle','depuis','pour'];
  if (fr.filter(w => text.toLowerCase().includes(w)).length >= 2) return 'fr';
  return 'fr';
}

// ─── AI INTAKE ENGINE ─────────────────────────────────────────────────────────
export async function processEmailToTicket(emailBody, emailSubject, fromName) {
  const groq = getGroq();

  if (!groq) {
    // Heuristic fallback
    const lower = (emailBody + ' ' + emailSubject).toLowerCase();
    let category = 'information', priority = 'medium', sentiment = 'neutral';
    if (lower.includes('factur') || lower.includes('remboursement') || lower.includes('prélèvement')) category = 'billing';
    else if (lower.includes('internet') || lower.includes('box') || lower.includes('connexion') || lower.includes('panne')) category = 'technical';
    else if (lower.includes('résiliation') || lower.includes('annuler') || lower.includes('إلغاء')) category = 'cancellation';
    else if (lower.includes('inadmissible') || lower.includes('inacceptable') || lower.includes('réclamation')) category = 'complaint';
    if (lower.includes('urgent') || lower.includes('inadmissible') || lower.includes('critique')) priority = 'high';
    if (lower.includes('inadmissible') || lower.includes('inacceptable')) sentiment = 'angry';
    else if (lower.includes('problème') || lower.includes('ne fonctionne')) sentiment = 'negative';
    const lang = await detectLanguage(emailBody);
    return {
      subject: emailSubject || 'Demande client',
      ai_summary: `Email de ${fromName}. ${emailBody.slice(0, 150)}...`,
      category, priority, sentiment, language: lang, ai_confidence: 0.65, missing_info: []
    };
  }

  try {
    const resp = await groq.chat.completions.create({
      model: 'llama-3.3-70b-versatile',
      messages: [{
        role: 'user',
        content: `You are an AI intake engine for a customer support BPO. Analyze this customer email and extract structured data. Respond ONLY with valid JSON.

From: ${fromName}
Subject: ${emailSubject}
Body: ${emailBody.slice(0, 800)}

Required JSON:
{
  "subject": "clear ticket title (max 80 chars)",
  "ai_summary": "2-3 sentence summary of the issue and customer emotion",
  "category": "billing|technical|complaint|information|cancellation|other",
  "priority": "low|medium|high|critical",
  "sentiment": "positive|neutral|negative|angry",
  "language": "fr|en|ar",
  "ai_confidence": 0.0-1.0,
  "missing_info": ["list of key missing info if any"],
  "key_facts": ["important facts extracted from email"]
}`
      }],
      temperature: 0.1, max_tokens: 400
    });

    const text = resp.choices[0].message.content.trim();
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (jsonMatch) return JSON.parse(jsonMatch[0]);
    throw new Error('No JSON');
  } catch (err) {
    console.error('Email processing error:', err.message);
    return { subject: emailSubject || 'Email client', ai_summary: emailBody.slice(0, 200), category: 'information', priority: 'medium', sentiment: 'neutral', language: 'fr', ai_confidence: 0.5, missing_info: [] };
  }
}

// ─── REPLY SUGGESTION ─────────────────────────────────────────────────────────
export async function generateReplySuggestion({ ticket, kbEntries, tone = 'professional', companyName = 'notre entreprise' }) {
  const groq = getGroq();
  const relevantKB = searchKB((ticket._first_message || ticket.subject) + ' ' + (ticket.ai_summary || ''), kbEntries);
  const kbCtx = relevantKB.length > 0 ? relevantKB.map(k => `[${k.title}]: ${k.content}`).join('\n\n') : 'Aucune information spécifique disponible.';
  const lang = ticket.language || 'fr';
  const firstName = ticket.customer_name?.split(' ')[0] || 'Client';
  const tones = { professional: 'professionnel et formel', empathetic: 'empathique et très compréhensif', friendly: 'amical et chaleureux' };
  const langInst = { fr: 'Réponds UNIQUEMENT en français.', ar: 'أجب باللغة العربية الفصحى فقط.', en: 'Reply ONLY in English.' };

  if (!groq) return generateMockReply(ticket, tone, lang, firstName, companyName);

  try {
    const resp = await groq.chat.completions.create({
      model: 'llama-3.3-70b-versatile',
      messages: [
        { role: 'system', content: `Tu es un agent du service client pour ${companyName}. Ton ton est ${tones[tone] || tones.professional}. ${langInst[lang] || langInst.fr}\n\nINFORMATIONS DISPONIBLES:\n${kbCtx}\n\nRÈGLES:\n- N'invente jamais d'informations non présentes\n- Utilise le prénom du client\n- Propose toujours une prochaine étape\n- Maximum 150 mots\n- Ne commence pas par "Bien sûr" ou "Certainement"` },
        { role: 'user', content: `Ticket #${ticket.ticket_number} — Priorité: ${ticket.priority} — Catégorie: ${ticket.category}\nSentiment client: ${ticket.sentiment}\n\nMessage client (${firstName}):\n"${ticket._first_message || ticket.subject}"\n\nRésumé IA: ${ticket.ai_summary || 'N/A'}\n\nRédige la réponse:` }
      ],
      temperature: 0.4, max_tokens: 400
    });
    return { text: resp.choices[0].message.content.trim(), model: 'llama-3.3-70b-versatile', kb_used: relevantKB.length > 0, kb_entries: relevantKB.map(k => k.title) };
  } catch (err) {
    return generateMockReply(ticket, tone, lang, firstName, companyName);
  }
}

// ─── SUMMARIZE ────────────────────────────────────────────────────────────────
export async function summarizeTicket(messages) {
  const groq = getGroq();
  const convo = messages.slice(-10).map(m => `${m.sender_type === 'customer' ? 'Client' : 'Agent'}: ${m.content}`).join('\n');
  if (!groq) return { summary: 'Résumé non disponible (configurez GROQ_API_KEY).' };
  try {
    const resp = await groq.chat.completions.create({
      model: 'llama-3.3-70b-versatile',
      messages: [{ role: 'user', content: `Résume cette conversation support en 3-4 phrases max. Inclus: problème principal, actions entreprises, état actuel.\n\n${convo}\n\nRésumé:` }],
      temperature: 0.3, max_tokens: 200
    });
    return { summary: resp.choices[0].message.content.trim() };
  } catch (err) { return { summary: 'Erreur résumé.' }; }
}

// ─── CLASSIFY ─────────────────────────────────────────────────────────────────
export async function classifyTicket(content) {
  const groq = getGroq();
  if (!groq) {
    const l = content.toLowerCase();
    let category = 'information', priority = 'medium', sentiment = 'neutral';
    if (l.includes('factur') || l.includes('remboursement') || l.includes('prélèvement')) category = 'billing';
    else if (l.includes('internet') || l.includes('box') || l.includes('panne') || l.includes('connexion')) category = 'technical';
    else if (l.includes('résiliation') || l.includes('annuler')) category = 'cancellation';
    else if (l.includes('inadmissible') || l.includes('inacceptable')) category = 'complaint';
    if (l.includes('urgent') || l.includes('inadmissible') || l.includes('panne')) priority = 'high';
    if (l.includes('inadmissible') || l.includes('inacceptable')) sentiment = 'angry';
    else if (l.includes('problème') || l.includes('lent') || l.includes('ne fonctionne')) sentiment = 'negative';
    return { category, priority, sentiment };
  }
  try {
    const resp = await groq.chat.completions.create({
      model: 'llama-3.3-70b-versatile',
      messages: [{ role: 'user', content: `Classify this support message. Respond ONLY with JSON.\nMessage: "${content.slice(0,500)}"\nJSON: {"category":"billing|technical|complaint|information|cancellation|other","priority":"low|medium|high|critical","sentiment":"positive|neutral|negative|angry"}` }],
      temperature: 0.1, max_tokens: 100
    });
    const m = resp.choices[0].message.content.match(/\{[^}]+\}/);
    if (m) return JSON.parse(m[0]);
  } catch (err) {}
  return { category: 'information', priority: 'medium', sentiment: 'neutral' };
}

// ─── MOCK REPLIES ─────────────────────────────────────────────────────────────
function generateMockReply(ticket, tone, language, firstName, companyName) {
  const cat = ticket.category || 'information';
  const replies = {
    billing: {
      fr: `Bonjour ${firstName},\n\nNous vous remercions de nous avoir contactés et nous nous excusons sincèrement pour ce désagrément.\n\nNous avons pris note de votre demande concernant la facturation et notre équipe la traitera en priorité. Vous recevrez une réponse détaillée sous 48 heures ouvrables.\n\nN'hésitez pas à nous communiquer votre numéro de contrat pour accélérer le traitement.\n\nCordialement,\nService Client ${companyName}`,
      ar: `مرحباً ${firstName}،\n\nشكراً لتواصلكم معنا. نعتذر بشدة عن هذا الإزعاج.\n\nلقد استلمنا طلبكم وسيتم معالجته على وجه الأولوية خلال 48 ساعة عمل.\n\nمع تحيات خدمة العملاء`,
      en: `Dear ${firstName},\n\nThank you for contacting us. We sincerely apologize for the inconvenience.\n\nWe have noted your billing request and our team will prioritize it. You will receive a detailed response within 48 business hours.\n\nBest regards,\nCustomer Service Team`
    },
    technical: {
      fr: `Bonjour ${firstName},\n\nNous comprenons votre frustration et nous nous en excusons.\n\nPour résoudre ce problème technique, veuillez: 1) Débrancher votre équipement 30 secondes puis le rebrancher. 2) Vérifier tous les câbles. 3) Si le problème persiste, notre technicien interviendra sous 48 à 72 heures.\n\nSouhaitez-vous planifier une intervention ?\n\nCordialement,\nService Technique`,
      ar: `مرحباً ${firstName}،\n\nنتفهم إحباطكم ونعتذر. للحل: 1) افصل الجهاز 30 ثانية ثم أعد توصيله. 2) تحقق من الكابلات. إذا استمرت المشكلة، سيزورك فريقنا خلال 48-72 ساعة.\n\nمع تحيات فريق الدعم الفني`,
      en: `Dear ${firstName},\n\nWe understand your frustration. Please try: 1) Unplug your device for 30 seconds then plug it back in. 2) Check all cable connections. If the issue persists, our technician will visit within 48-72 hours.\n\nBest regards,\nTechnical Support`
    },
    cancellation: {
      fr: `Bonjour ${firstName},\n\nNous avons bien reçu votre demande de résiliation et nous en prenons bonne note.\n\nPour procéder, un préavis de 30 jours est requis. Des frais de résiliation anticipée peuvent s'appliquer selon votre contrat.\n\nNotre équipe vous contactera sous 24 heures pour vous expliquer les démarches et conditions spécifiques à votre dossier.\n\nCordialement,\nService Client`,
      ar: `مرحباً ${firstName}،\n\nاستلمنا طلب إلغاء اشتراككم. يتطلب ذلك إشعاراً مسبقاً مدته 30 يوماً. سيتواصل معكم فريقنا خلال 24 ساعة.\n\nمع تحيات خدمة العملاء`,
      en: `Dear ${firstName},\n\nWe have received your cancellation request. A 30-day notice period is required. Our team will contact you within 24 hours to complete the process.\n\nBest regards`
    },
    complaint: {
      fr: `Bonjour ${firstName},\n\nNous avons bien reçu votre réclamation et nous vous remercions de nous en avoir informés. Nous prenons votre retour très au sérieux.\n\nVotre dossier a été escaladé à notre responsable qualité qui vous contactera personnellement dans les 4 heures ouvrables pour apporter une solution adaptée.\n\nNous vous remercions de votre patience.\n\nCordialement,\nDirection Service Client`,
      en: `Dear ${firstName},\n\nWe have received your complaint and take it very seriously. Your case has been escalated to our quality manager who will contact you personally within 4 business hours.\n\nThank you for your patience.\n\nBest regards`
    },
    information: {
      fr: `Bonjour ${firstName},\n\nNous vous remercions pour votre demande d'information.\n\nNotre équipe est en train de préparer une réponse complète à votre question. Vous recevrez toutes les informations nécessaires sous 24 heures ouvrables.\n\nN'hésitez pas à nous contacter pour toute question complémentaire.\n\nCordialement,\nService Client ${companyName}`,
      ar: `مرحباً ${firstName}،\n\nشكراً لاستفساركم. سيرد عليكم فريقنا بشكل تفصيلي خلال 24 ساعة عمل.\n\nمع تحيات خدمة العملاء`,
      en: `Dear ${firstName},\n\nThank you for your inquiry. Our team will provide you with a detailed response within 24 business hours.\n\nBest regards`
    }
  };
  const catReplies = replies[cat] || replies.information;
  return { text: catReplies[language] || catReplies.fr || catReplies.en, model: 'mock-fallback', kb_used: false, kb_entries: [], note: 'Add GROQ_API_KEY for real AI' };
}
