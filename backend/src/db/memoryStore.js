// AgentIQ v2 — In-memory store (no DB required for demo)
import { v4 as uuidv4 } from 'uuid';
import bcrypt from 'bcryptjs';

const COMPANY_ID = '00000000-0000-0000-0000-000000000001';
const ADMIN_ID   = '00000000-0000-0000-0000-000000000010';
const AGENT1_ID  = '00000000-0000-0000-0000-000000000012';
const AGENT2_ID  = '00000000-0000-0000-0000-000000000013';

// bcrypt hash of "password"
const PH = '$2a$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi';

export const store = {
  companies: [{
    id: COMPANY_ID,
    name: 'TeleCom Tunisie Demo',
    slug: 'telecom-demo',
    industry: 'telecommunications',
    country: 'TN',
    language_primary: 'fr',
    plan: 'growth',
    is_active: true,
    settings: {},
    created_at: new Date().toISOString()
  }],

  users: [
    { id: ADMIN_ID,  company_id: COMPANY_ID, email: 'admin@demo.com',  password_hash: PH, full_name: 'Ahmed Ben Ali',     role: 'admin', is_active: true, last_login: null, created_at: new Date().toISOString() },
    { id: AGENT1_ID, company_id: COMPANY_ID, email: 'agent@demo.com',  password_hash: PH, full_name: 'Youssef Mansouri', role: 'agent', is_active: true, last_login: null, created_at: new Date().toISOString() },
    { id: AGENT2_ID, company_id: COMPANY_ID, email: 'agent2@demo.com', password_hash: PH, full_name: 'Mariem Chaabane',  role: 'agent', is_active: true, last_login: null, created_at: new Date().toISOString() }
  ],

  tickets: buildDemoTickets(),
  ticket_messages: [],
  ai_suggestions: [],
  knowledge_base: buildDemoKB(),
  audit_logs: [],
  email_queue: buildDemoEmailQueue()
};

// ─── NEW STATUS PIPELINE ──────────────────────────────────────────────────────
// new_email → ai_processing → pending_admin_approval → assigned → accepted
// → in_progress → pending_admin_review → resolved → closed
// (side: waiting_for_info, escalated)

function buildDemoTickets() {
  const now = Date.now();
  const h = 3600000;

  return [
    {
      id: uuidv4(),
      company_id: COMPANY_ID,
      ticket_number: 1001,
      subject: 'Double prélèvement sur mon compte – remboursement urgent',
      customer_name: 'Mohamed Gharbi',
      customer_email: 'm.gharbi@email.tn',
      customer_phone: '+216 71 234 567',
      channel: 'email',
      status: 'pending_admin_approval',
      priority: 'high',
      category: 'billing',
      language: 'fr',
      sentiment: 'angry',
      assigned_to: null,
      accepted_at: null,
      resolved_at: null,
      first_response_at: null,
      tags: ['remboursement', 'double-prélèvement'],
      ai_summary: 'Client signale un double prélèvement de 89 TND les 15 et 16 janvier. Demande remboursement immédiat. Ton très mécontent.',
      ai_confidence: 0.94,
      ai_suggested_agent: AGENT1_ID,
      ai_suggested_priority: 'high',
      metadata: {},
      _first_message: "Bonjour, j'ai été prélevé deux fois ce mois-ci pour mon abonnement. Le montant de 89 TND a été débité deux fois le 15 et le 16 janvier. Je demande un remboursement immédiat. C'est inacceptable !",
      created_at: new Date(now - 2 * h).toISOString(),
      updated_at: new Date(now - 2 * h).toISOString()
    },
    {
      id: uuidv4(),
      company_id: COMPANY_ID,
      ticket_number: 1002,
      subject: 'Internet très lent depuis 3 jours',
      customer_name: 'Fatma Riahi',
      customer_email: 'f.riahi@gmail.com',
      customer_phone: '+216 22 345 678',
      channel: 'email',
      status: 'in_progress',
      priority: 'medium',
      category: 'technical',
      language: 'fr',
      sentiment: 'negative',
      assigned_to: AGENT1_ID,
      accepted_at: new Date(now - 5 * h).toISOString(),
      resolved_at: null,
      first_response_at: new Date(now - 4 * h).toISOString(),
      tags: ['internet', 'lenteur'],
      ai_summary: 'Client signale une connexion très lente (2 Mbps au lieu de 100 Mbps) depuis 3 jours. Redémarrages box infructueux.',
      ai_confidence: 0.91,
      ai_suggested_agent: AGENT1_ID,
      ai_suggested_priority: 'medium',
      metadata: {},
      _first_message: "Depuis 3 jours ma connexion internet est très lente. Je paye pour la fibre optique 100 Mbps mais j'ai à peine 2 Mbps. J'ai essayé de redémarrer la box plusieurs fois sans succès.",
      created_at: new Date(now - 8 * h).toISOString(),
      updated_at: new Date(now - 1 * h).toISOString()
    },
    {
      id: uuidv4(),
      company_id: COMPANY_ID,
      ticket_number: 1003,
      subject: 'طلب إلغاء الاشتراك',
      customer_name: 'Khaled Bouazizi',
      customer_email: 'k.bouazizi@yahoo.com',
      customer_phone: '+216 98 456 789',
      channel: 'email',
      status: 'assigned',
      priority: 'medium',
      category: 'cancellation',
      language: 'ar',
      sentiment: 'neutral',
      assigned_to: AGENT2_ID,
      accepted_at: null,
      resolved_at: null,
      first_response_at: null,
      tags: ['résiliation', 'arabic'],
      ai_summary: 'طلب إلغاء اشتراك الإنترنت. لم يذكر السبب. يطلب تفاصيل الإجراءات.',
      ai_confidence: 0.88,
      ai_suggested_agent: AGENT2_ID,
      ai_suggested_priority: 'medium',
      metadata: {},
      _first_message: 'أريد إلغاء اشتراكي في خدمة الإنترنت. أرجو إرسال طلب الإلغاء وإعلامي بالإجراءات اللازمة.',
      created_at: new Date(now - 6 * h).toISOString(),
      updated_at: new Date(now - 6 * h).toISOString()
    },
    {
      id: uuidv4(),
      company_id: COMPANY_ID,
      ticket_number: 1004,
      subject: 'Box internet ne s\'allume plus',
      customer_name: 'Rami Sfar',
      customer_email: 'rami.sfar@outlook.com',
      customer_phone: '+216 55 567 890',
      channel: 'email',
      status: 'pending_admin_review',
      priority: 'critical',
      category: 'technical',
      language: 'fr',
      sentiment: 'negative',
      assigned_to: AGENT1_ID,
      accepted_at: new Date(now - 10 * h).toISOString(),
      resolved_at: null,
      first_response_at: new Date(now - 9 * h).toISOString(),
      tags: ['box', 'panne', 'critique'],
      ai_summary: 'Box complètement éteinte depuis ce matin, câble d\'alimentation vérifié. Nécessite intervention technique sur site.',
      ai_confidence: 0.96,
      ai_suggested_agent: AGENT1_ID,
      ai_suggested_priority: 'critical',
      metadata: {},
      _first_message: "Ma box internet ne s'allume plus depuis ce matin. Tous les voyants sont éteints. J'ai vérifié le câble d'alimentation, il est bien branché.",
      _agent_reply: "Bonjour M. Sfar,\n\nNous nous excusons pour cette panne. Suite à votre signalement, notre équipe technique interviendra à votre domicile dans les 48 heures pour résoudre ce problème.\n\nUn technicien vous contactera au +216 55 567 890 pour confirmer le rendez-vous.\n\nCordialement,\nService Technique TeleCom Tunisie",
      created_at: new Date(now - 12 * h).toISOString(),
      updated_at: new Date(now - 0.5 * h).toISOString()
    },
    {
      id: uuidv4(),
      company_id: COMPANY_ID,
      ticket_number: 1005,
      subject: 'Remboursement non reçu depuis 3 semaines',
      customer_name: 'Tarek Hamdi',
      customer_email: 't.hamdi@email.tn',
      customer_phone: '+216 71 678 901',
      channel: 'email',
      status: 'escalated',
      priority: 'high',
      category: 'billing',
      language: 'fr',
      sentiment: 'angry',
      assigned_to: AGENT1_ID,
      accepted_at: new Date(now - 24 * h).toISOString(),
      resolved_at: null,
      first_response_at: new Date(now - 23 * h).toISOString(),
      tags: ['escalade', 'remboursement', 'urgent'],
      ai_summary: 'Client attend remboursement de 120 TND depuis 3 semaines. 2 appels sans résultat. Menace réclamation formelle. Risque élevé.',
      ai_confidence: 0.97,
      ai_suggested_agent: AGENT1_ID,
      ai_suggested_priority: 'high',
      metadata: {},
      _first_message: "Je n'ai toujours pas reçu mon remboursement de 120 TND promis il y a 3 semaines. J'ai appelé 2 fois votre service client sans résultat. Si je ne reçois pas de réponse aujourd'hui, je ferai une réclamation formelle.",
      created_at: new Date(now - 30 * h).toISOString(),
      updated_at: new Date(now - 2 * h).toISOString()
    },
    {
      id: uuidv4(),
      company_id: COMPANY_ID,
      ticket_number: 1006,
      subject: 'Request for upgrade to Business Pro plan',
      customer_name: 'Sarah Johnson',
      customer_email: 's.johnson@company.com',
      customer_phone: '+33 6 12 34 56 78',
      channel: 'email',
      status: 'resolved',
      priority: 'low',
      category: 'information',
      language: 'en',
      sentiment: 'positive',
      assigned_to: AGENT2_ID,
      accepted_at: new Date(now - 48 * h).toISOString(),
      resolved_at: new Date(now - 24 * h).toISOString(),
      first_response_at: new Date(now - 47 * h).toISOString(),
      tags: ['upgrade', 'business'],
      ai_summary: 'Client requesting upgrade to Business Pro. Interested in features and migration process. High-value prospect.',
      ai_confidence: 0.89,
      ai_suggested_agent: AGENT2_ID,
      ai_suggested_priority: 'low',
      metadata: {},
      _first_message: "Hello, I'm interested in upgrading my current plan to the Business Pro package. Could you please provide more details about the features included and the migration process?",
      created_at: new Date(now - 50 * h).toISOString(),
      updated_at: new Date(now - 24 * h).toISOString()
    },
    {
      id: uuidv4(),
      company_id: COMPANY_ID,
      ticket_number: 1007,
      subject: 'Nouveau email reçu – problème de facturation',
      customer_name: 'Leila Ben Hassen',
      customer_email: 'leila.bh@gmail.com',
      customer_phone: '+216 25 789 012',
      channel: 'email',
      status: 'new_email',
      priority: 'medium',
      category: null,
      language: 'fr',
      sentiment: null,
      assigned_to: null,
      accepted_at: null,
      resolved_at: null,
      first_response_at: null,
      tags: [],
      ai_summary: null,
      ai_confidence: null,
      ai_suggested_agent: null,
      ai_suggested_priority: null,
      metadata: {},
      _first_message: "Bonjour, suite à mon déménagement à l'étranger, je souhaite résilier mon contrat avant la date d'échéance. Pouvez-vous m'indiquer les frais de résiliation anticipée et la procédure à suivre ? Merci d'avance.",
      created_at: new Date(now - 0.3 * h).toISOString(),
      updated_at: new Date(now - 0.3 * h).toISOString()
    },
    {
      id: uuidv4(),
      company_id: COMPANY_ID,
      ticket_number: 1008,
      subject: 'Code de déblocage téléphone',
      customer_name: 'Ines Khedher',
      customer_email: 'ines.k@mail.com',
      customer_phone: '+216 91 890 123',
      channel: 'email',
      status: 'accepted',
      priority: 'low',
      category: 'information',
      language: 'fr',
      sentiment: 'neutral',
      assigned_to: AGENT2_ID,
      accepted_at: new Date(now - 3 * h).toISOString(),
      resolved_at: null,
      first_response_at: null,
      tags: ['déblocage'],
      ai_summary: 'Client demande code déblocage Samsung. Contrat terminé depuis 2 ans. Procédure standard applicable.',
      ai_confidence: 0.93,
      ai_suggested_agent: AGENT2_ID,
      ai_suggested_priority: 'low',
      metadata: {},
      _first_message: "Bonjour, j'ai besoin du code de déblocage pour mon téléphone Samsung que j'ai acheté avec votre opérateur il y a 2 ans. Mon contrat est terminé.",
      created_at: new Date(now - 4 * h).toISOString(),
      updated_at: new Date(now - 3 * h).toISOString()
    }
  ];
}

function buildDemoKB() {
  return [
    { id: uuidv4(), company_id: COMPANY_ID, title: 'Politique de remboursement', content: 'Les remboursements sont traités dans un délai de 10 à 15 jours ouvrables. Pour tout double prélèvement, le remboursement est prioritaire et traité sous 5 jours ouvrables. Le client doit fournir son numéro de contrat et les dates des prélèvements concernés. Contactez le service facturation au 71 XXX XXX.', category: 'billing', language: 'fr', is_active: true, created_at: new Date().toISOString() },
    { id: uuidv4(), company_id: COMPANY_ID, title: 'Procédure de résiliation', content: 'La résiliation de contrat nécessite un préavis de 30 jours. Les frais de résiliation anticipée sont de 50% du montant restant dû sur la durée minimale du contrat. La demande doit être faite par courrier recommandé ou via notre espace client en ligne. Le matériel (box, décodeur) doit être restitué sous 15 jours.', category: 'cancellation', language: 'fr', is_active: true, created_at: new Date().toISOString() },
    { id: uuidv4(), company_id: COMPANY_ID, title: 'Dépannage box internet', content: 'En cas de problème avec la box internet: 1) Débranchez la box 30 secondes puis rebranchez. 2) Vérifiez que tous les câbles sont bien connectés. 3) Si le voyant DSL est éteint ou rouge, contactez le support technique. 4) Pour une intervention sur site, le délai est de 48 à 72 heures ouvrables.', category: 'technical', language: 'fr', is_active: true, created_at: new Date().toISOString() },
    { id: uuidv4(), company_id: COMPANY_ID, title: 'Offres et tarifs 2024', content: 'Pack Starter: 30 TND/mois - 4 Mbps ADSL. Pack Essential: 55 TND/mois - 20 Mbps VDSL. Pack Fibre 100: 89 TND/mois - 100 Mbps Fibre. Pack Business Pro: 149 TND/mois - 200 Mbps + IP fixe + support prioritaire. Tous les abonnements incluent une TV box avec 80 chaînes. Engagement 12 mois minimum.', category: 'information', language: 'fr', is_active: true, created_at: new Date().toISOString() },
    { id: uuidv4(), company_id: COMPANY_ID, title: 'Déblocage téléphone', content: 'Le déblocage des téléphones est gratuit après la fin de la période d\'engagement (12 ou 24 mois). La demande se fait via l\'espace client ou en agence avec présentation du CIN. Le code de déblocage est envoyé par SMS sous 72 heures. Pour les appareils hors engagement, des frais de 25 TND s\'appliquent.', category: 'information', language: 'fr', is_active: true, created_at: new Date().toISOString() }
  ];
}

function buildDemoEmailQueue() {
  return [
    { id: uuidv4(), from_email: 'new.client@gmail.com', from_name: 'Nouveau Client', subject: 'Problème avec ma facture du mois', body: "Bonjour, je viens de recevoir ma facture et je constate qu'elle est anormalement élevée par rapport au mois précédent. Le montant est de 145 TND au lieu de 89 TND habituellement. Pourriez-vous vérifier et me donner une explication ? Merci.", received_at: new Date(Date.now() - 600000).toISOString(), processed: false }
  ];
}

// ─── Query helpers ─────────────────────────────────────────────────────────────
export const storeQuery = {
  findUser: (email) => store.users.find(u => u.email === email && u.is_active),
  findUserById: (id) => store.users.find(u => u.id === id),
  findCompanyById: (id) => store.companies.find(c => c.id === id),

  getTickets(companyId, filters = {}) {
    let t = store.tickets.filter(t => t.company_id === companyId);
    if (filters.status && filters.status !== 'all') {
      if (Array.isArray(filters.status)) t = t.filter(x => filters.status.includes(x.status));
      else t = t.filter(x => x.status === filters.status);
    }
    if (filters.assigned_to) t = t.filter(x => x.assigned_to === filters.assigned_to);
    if (filters.priority)    t = t.filter(x => x.priority === filters.priority);
    return t.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
  },

  getTicketById: (id, companyId) => store.tickets.find(t => t.id === id && t.company_id === companyId),

  getTicketMessages(ticketId) {
    return store.ticket_messages
      .filter(m => m.ticket_id === ticketId)
      .sort((a, b) => new Date(a.created_at) - new Date(b.created_at));
  },

  createTicket(data) {
    const ticket = {
      id: uuidv4(), ticket_number: 1000 + store.tickets.length + 1,
      status: 'new_email', priority: 'medium', language: 'fr',
      sentiment: null, assigned_to: null, accepted_at: null,
      resolved_at: null, first_response_at: null, tags: [],
      ai_summary: null, ai_confidence: null,
      ai_suggested_agent: null, ai_suggested_priority: null,
      metadata: {},
      created_at: new Date().toISOString(), updated_at: new Date().toISOString(),
      ...data
    };
    store.tickets.push(ticket);
    return ticket;
  },

  updateTicket(id, companyId, updates) {
    const idx = store.tickets.findIndex(t => t.id === id && t.company_id === companyId);
    if (idx === -1) return null;
    store.tickets[idx] = { ...store.tickets[idx], ...updates, updated_at: new Date().toISOString() };
    return store.tickets[idx];
  },

  addMessage(data) {
    const msg = { id: uuidv4(), ai_generated: false, ai_edited: false, is_internal: false, metadata: {}, created_at: new Date().toISOString(), ...data };
    store.ticket_messages.push(msg);
    return msg;
  },

  saveAiSuggestion(data) {
    const s = { id: uuidv4(), action: 'pending', created_at: new Date().toISOString(), ...data };
    store.ai_suggestions.push(s);
    return s;
  },

  updateAiSuggestion(id, updates) {
    const idx = store.ai_suggestions.findIndex(s => s.id === id);
    if (idx !== -1) store.ai_suggestions[idx] = { ...store.ai_suggestions[idx], ...updates, acted_at: new Date().toISOString() };
  },

  getKB: (companyId) => store.knowledge_base.filter(k => k.company_id === companyId && k.is_active),

  addKBEntry(data) {
    const e = { id: uuidv4(), is_active: true, created_at: new Date().toISOString(), updated_at: new Date().toISOString(), ...data };
    store.knowledge_base.push(e);
    return e;
  },

  addAuditLog(data) {
    store.audit_logs.push({ id: uuidv4(), created_at: new Date().toISOString(), ...data });
  },

  getAgents: (companyId) => store.users.filter(u => u.company_id === companyId && u.role === 'agent'),

  getDashboardStats(companyId) {
    const tickets = store.tickets.filter(t => t.company_id === companyId);
    const today = new Date(); today.setHours(0,0,0,0);
    const todayTickets = tickets.filter(t => new Date(t.created_at) >= today);
    const suggestions = store.ai_suggestions.filter(s => s.company_id === companyId);
    const aiUsed = suggestions.filter(s => s.action === 'sent_as_is' || s.action === 'edited_then_sent').length;

    // SLA: respond within 4h for high/critical, 24h for others
    const breachedSLA = tickets.filter(t => {
      if (t.status === 'resolved' || t.status === 'closed') return false;
      const ageH = (Date.now() - new Date(t.created_at)) / 3600000;
      return (t.priority === 'high' || t.priority === 'critical') ? ageH > 4 : ageH > 24;
    }).length;

    return {
      total_tickets: tickets.length,
      new_email: tickets.filter(t => t.status === 'new_email').length,
      pending_admin_approval: tickets.filter(t => t.status === 'pending_admin_approval').length,
      in_progress: tickets.filter(t => t.status === 'in_progress').length,
      pending_admin_review: tickets.filter(t => t.status === 'pending_admin_review').length,
      escalated: tickets.filter(t => t.status === 'escalated').length,
      resolved_today: todayTickets.filter(t => t.status === 'resolved').length,
      critical_active: tickets.filter(t => t.priority === 'critical' && !['resolved','closed'].includes(t.status)).length,
      sla_breached: breachedSLA,
      ai_suggestions_total: suggestions.length,
      ai_adoption_rate: suggestions.length > 0 ? Math.round((aiUsed / suggestions.length) * 100) : 0,
      ai_time_saved_min: aiUsed * 8, // avg 8 min saved per AI-assisted response
      tickets_by_category: tickets.reduce((a, t) => { a[t.category||'other'] = (a[t.category||'other']||0)+1; return a; }, {}),
      tickets_by_status: tickets.reduce((a, t) => { a[t.status] = (a[t.status]||0)+1; return a; }, {}),
      recent_tickets: tickets.slice(0, 5),
      email_queue_count: store.email_queue.filter(e => !e.processed).length
    };
  }
};
