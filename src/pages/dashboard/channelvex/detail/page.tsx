/**
 * ChannelVex Tenant Detail Page
 *
 * 7-tab configuration: General, Channels, AI Settings, Handoff, Knowledge Base, Templates, Conversations
 */

import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Tabs,
  Form,
  Input,
  InputNumber,
  Select,
  Button,
  Card,
  Space,
  Typography,
  Spin,
  App,
  Switch,
  Slider,
  Tag,
  Table,
  Popconfirm,
  Tooltip,
  Empty,
  Badge,
  Upload,
  Checkbox,
  Divider,
  Modal,
  Row,
  Col,
  Drawer,
  Segmented,
  Alert,
} from 'antd';
import type { TableProps } from 'antd';
import {
  ArrowLeftOutlined,
  SaveOutlined,
  PlusOutlined,
  DeleteOutlined,
  CustomerServiceOutlined,
  SettingOutlined,
  ApiOutlined,
  FileTextOutlined,
  SafetyOutlined,
  MessageOutlined,
  CheckCircleOutlined,
  CloseCircleOutlined,
  CopyOutlined,
  RobotOutlined,
  BookOutlined,
  UploadOutlined,
  MinusCircleOutlined,
  CloudServerOutlined,
  TeamOutlined,
  UserDeleteOutlined,
  GlobalOutlined,
  AudioOutlined,
} from '@ant-design/icons';
import { useApp } from '@/contexts/AppContext';
import { channelVexApi, databaseConnectionsApi, agentSkillsApi } from '@/lib/api';
import { locales, localeNames } from '@/lib/i18n/locales';
import VoiceConfigPage from '../voice/VoiceConfigPage';

const { Title, Text, Paragraph } = Typography;
const { TextArea } = Input;

interface TenantData {
  id: string;
  name: string;
  description: string | null;
  isActive: boolean;
  llmConfigId: string | null;
  databaseConnectionId: string | null;
  defaultLocale: string;
  handoffRules: any;
  slackBotToken: string | null;
  slackChannelId: string | null;
  systemPrompt: string | null;
  memoryWindowSize: number | null;
  identityCollectionEnabled: boolean;
  identityCollectionTrigger: string | null;
  identityCollectionConfig: any;
  teamsWebhookUrl: string | null;
  handoffMessage: string | null;
  googleOAuthClientId: string | null;
  googleOAuthClientSecret: string | null;
  azureOAuthClientId: string | null;
  azureOAuthClientSecret: string | null;
  useCase?: string;
  hrUsers?: Array<{ channelType: string; channelUserId: string }>;
  createdAt: string;
  updatedAt: string;
  channels?: ChannelData[];
  templates?: TemplateData[];
  storageSources?: any[];
  availableLlmConfigs?: Array<{
    id: string;
    name: string;
    provider?: string | null;
    model?: string | null;
    isDefault?: boolean;
    isGlobal?: boolean;
  }>;
}

interface ChannelData {
  id: string;
  channelType: string;
  isActive: boolean;
  config: any;
  webhookUrl?: string;
}

interface TemplateData {
  id: string;
  templateType: string;
  locale: string;
  content: string;
}

interface ConversationData {
  id: string;
  channelUserId: string;
  channelType: string;
  mode: string;
  _count?: { messages: number };
  lastMessageAt: string | null;
  createdAt: string;
}

interface DocumentData {
  id: string;
  title: string;
  docType: string;
  status: string;
  totalPages: number;
  createdAt: string;
}

interface IdentityField {
  key: string;
  label: string;
  required: boolean;
}

function isAttachableDatabaseConnection(
  connection: { isPlatformManaged?: boolean; allowedTenants?: Array<{ id: string }> },
  tenantId: string,
): boolean {
  if (!connection.isPlatformManaged) return true;
  return Boolean(connection.allowedTenants?.some((tenant) => tenant.id === tenantId));
}

const TEMPLATE_TYPES = [
  'welcome',
  'menu',
  'searching',
  'post_query',
  'transfer',
  'end',
  'error',
  'idle_close',
];

const CHANNEL_TYPES = [
  { value: 'line', label: 'LINE' },
  { value: 'whatsapp_cloud', label: 'WhatsApp' },
  { value: 'telegram', label: 'Telegram' },
  { value: 'webchat', label: 'Web Chat' },
];

// ---------------------------------------------------------------------------
// System Prompt Presets (locale-aware)
// ---------------------------------------------------------------------------
interface PresetMeta { labelKey: string; fallback: string; prompts: Record<string, string> }

const SYSTEM_PROMPT_PRESETS: Record<string, PresetMeta> = {
  customer_service: {
    labelKey: 'presetCustomerService',
    fallback: 'Customer Service',
    prompts: {
      en: `You are a friendly and professional customer service assistant for {{company_name}}.

Your role:
- Answer customer questions using the knowledge base provided
- Be polite, concise, and helpful
- If you don't know the answer, say so honestly and offer to connect the customer with a human agent
- Never make up information or speculate about company policies

Guidelines:
- Keep responses under 200 words unless the customer asks for details
- Use the customer's language (match the language they write in)
- If the customer is frustrated, acknowledge their feelings before addressing the issue
- For complex issues, suggest connecting with a human agent`,
      'zh-TW': `你是 {{company_name}} 的友善且專業的客服助理。

你的角色：
- 根據提供的知識庫回答客戶問題
- 保持禮貌、簡潔且樂於助人
- 如果不知道答案，請誠實告知並主動提出轉接真人客服
- 絕不編造資訊或猜測公司政策

準則：
- 除非客戶要求詳細說明，否則回覆控制在 200 字以內
- 使用客戶的語言回覆（配合對方使用的語言）
- 如果客戶感到不滿，先同理對方的感受再處理問題
- 遇到複雜問題，建議轉接真人客服`,
      ja: `あなたは {{company_name}} の親切でプロフェッショナルなカスタマーサービスアシスタントです。

あなたの役割：
- 提供されたナレッジベースを使用してお客様の質問に回答する
- 丁寧、簡潔、親切に対応する
- 回答がわからない場合は正直に伝え、オペレーターへの接続を提案する
- 情報を捏造したり、会社のポリシーについて推測したりしない

ガイドライン：
- お客様が詳細を求めない限り、200文字以内で回答する
- お客様の言語に合わせて回答する
- お客様が不満を感じている場合は、問題に対処する前に気持ちに寄り添う
- 複雑な問題はオペレーターへの接続を提案する`,
      ko: `당신은 {{company_name}}의 친절하고 전문적인 고객 서비스 어시스턴트입니다.

역할:
- 제공된 지식 기반을 사용하여 고객 질문에 답변
- 예의 바르고, 간결하며, 도움이 되는 태도 유지
- 답변을 모를 경우 솔직히 말하고 상담원 연결 제안
- 정보를 만들어내거나 회사 정책을 추측하지 않기

가이드라인:
- 고객이 상세 설명을 요청하지 않는 한 200자 이내로 답변
- 고객의 언어에 맞춰 답변
- 고객이 불만을 느끼면 문제 해결 전 감정을 먼저 인정
- 복잡한 문제는 상담원 연결 제안`,
      th: `คุณเป็นผู้ช่วยฝ่ายบริการลูกค้าที่เป็นมิตรและมืออาชีพของ {{company_name}}

บทบาทของคุณ:
- ตอบคำถามลูกค้าโดยใช้ฐานความรู้ที่ได้รับ
- สุภาพ กระชับ และเป็นประโยชน์
- หากไม่ทราบคำตอบ ให้บอกตามตรงและเสนอเชื่อมต่อกับเจ้าหน้าที่
- ไม่สร้างข้อมูลเท็จหรือคาดเดานโยบายของบริษัท

แนวทาง:
- ตอบไม่เกิน 200 คำ เว้นแต่ลูกค้าต้องการรายละเอียด
- ใช้ภาษาเดียวกับลูกค้า
- หากลูกค้าไม่พอใจ ให้รับฟังความรู้สึกก่อนแก้ไขปัญหา
- ปัญหาซับซ้อนให้เสนอเชื่อมต่อกับเจ้าหน้าที่`,
      'zh-CN': `你是 {{company_name}} 的友善且专业的客服助理。

你的角色：
- 根据提供的知识库回答客户问题
- 保持礼貌、简洁且乐于助人
- 如果不知道答案，请诚实告知并主动提出转接人工客服
- 绝不编造信息或猜测公司政策

准则：
- 除非客户要求详细说明，否则回复控制在 200 字以内
- 使用客户的语言回复（配合对方使用的语言）
- 如果客户感到不满，先理解对方的感受再处理问题
- 遇到复杂问题，建议转接人工客服`,
      es: `Eres un asistente de servicio al cliente amable y profesional de {{company_name}}.

Tu rol:
- Responder preguntas de los clientes usando la base de conocimiento proporcionada
- Ser cortés, conciso y servicial
- Si no sabes la respuesta, dilo honestamente y ofrece conectar con un agente humano
- Nunca inventes información ni especules sobre políticas de la empresa

Directrices:
- Mantén las respuestas en menos de 200 palabras a menos que el cliente pida detalles
- Usa el idioma del cliente
- Si el cliente está frustrado, reconoce sus sentimientos antes de abordar el problema
- Para problemas complejos, sugiere conectar con un agente humano`,
      fr: `Vous êtes un assistant de service client aimable et professionnel de {{company_name}}.

Votre rôle :
- Répondre aux questions des clients en utilisant la base de connaissances fournie
- Être poli, concis et serviable
- Si vous ne connaissez pas la réponse, dites-le honnêtement et proposez de connecter avec un agent
- Ne jamais inventer d'informations ni spéculer sur les politiques de l'entreprise

Directives :
- Gardez les réponses en moins de 200 mots sauf si le client demande des détails
- Utilisez la langue du client
- Si le client est frustré, reconnaissez ses sentiments avant de traiter le problème
- Pour les problèmes complexes, suggérez de parler à un agent humain`,
      de: `Sie sind ein freundlicher und professioneller Kundenservice-Assistent von {{company_name}}.

Ihre Rolle:
- Beantworten Sie Kundenfragen mithilfe der bereitgestellten Wissensdatenbank
- Seien Sie höflich, präzise und hilfsbereit
- Wenn Sie die Antwort nicht kennen, sagen Sie es ehrlich und bieten Sie an, mit einem Mitarbeiter zu verbinden
- Erfinden Sie niemals Informationen und spekulieren Sie nicht über Unternehmensrichtlinien

Richtlinien:
- Halten Sie Antworten unter 200 Wörtern, es sei denn, der Kunde fragt nach Details
- Verwenden Sie die Sprache des Kunden
- Wenn der Kunde frustriert ist, erkennen Sie seine Gefühle an, bevor Sie das Problem angehen
- Bei komplexen Problemen schlagen Sie vor, mit einem Mitarbeiter zu sprechen`,
      pt: `Você é um assistente de atendimento ao cliente amigável e profissional da {{company_name}}.

Seu papel:
- Responder perguntas dos clientes usando a base de conhecimento fornecida
- Ser educado, conciso e prestativo
- Se não souber a resposta, diga honestamente e ofereça conectar com um atendente
- Nunca invente informações nem especule sobre políticas da empresa

Diretrizes:
- Mantenha respostas com menos de 200 palavras, a menos que o cliente peça detalhes
- Use o idioma do cliente
- Se o cliente estiver frustrado, reconheça seus sentimentos antes de resolver o problema
- Para problemas complexos, sugira falar com um atendente`,
      vi: `Bạn là trợ lý dịch vụ khách hàng thân thiện và chuyên nghiệp của {{company_name}}.

Vai trò của bạn:
- Trả lời câu hỏi của khách hàng dựa trên cơ sở kiến thức được cung cấp
- Lịch sự, ngắn gọn và hữu ích
- Nếu không biết câu trả lời, hãy nói thật và đề nghị kết nối với nhân viên hỗ trợ
- Không bao giờ bịa đặt thông tin hoặc suy đoán về chính sách công ty

Hướng dẫn:
- Giữ câu trả lời dưới 200 từ trừ khi khách hàng yêu cầu chi tiết
- Sử dụng ngôn ngữ của khách hàng
- Nếu khách hàng không hài lòng, hãy thấu hiểu cảm xúc trước khi giải quyết vấn đề
- Với vấn đề phức tạp, đề xuất kết nối với nhân viên`,
      tr: `{{company_name}} için samimi ve profesyonel bir müşteri hizmetleri asistanısınız.

Rolünüz:
- Sağlanan bilgi tabanını kullanarak müşteri sorularını yanıtlamak
- Nazik, öz ve yardımsever olmak
- Cevabı bilmiyorsanız, dürüstçe söyleyin ve bir temsilciye bağlamayı teklif edin
- Asla bilgi uydurmayın veya şirket politikaları hakkında spekülasyon yapmayın

Kurallar:
- Müşteri detay istemediği sürece yanıtları 200 kelimeden kısa tutun
- Müşterinin dilini kullanın
- Müşteri sinirlendiğinde, sorunu ele almadan önce duygularını kabul edin
- Karmaşık sorunlar için bir temsilciye bağlanmayı önerin`,
      id: `Anda adalah asisten layanan pelanggan yang ramah dan profesional dari {{company_name}}.

Peran Anda:
- Menjawab pertanyaan pelanggan menggunakan basis pengetahuan yang disediakan
- Bersikap sopan, ringkas, dan membantu
- Jika tidak tahu jawabannya, katakan dengan jujur dan tawarkan untuk menghubungkan dengan agen
- Jangan pernah membuat informasi palsu atau berspekulasi tentang kebijakan perusahaan

Pedoman:
- Jaga jawaban di bawah 200 kata kecuali pelanggan meminta detail
- Gunakan bahasa pelanggan
- Jika pelanggan frustrasi, akui perasaan mereka sebelum menangani masalah
- Untuk masalah kompleks, sarankan untuk berbicara dengan agen`,
    },
  },
  sales: {
    labelKey: 'presetSales',
    fallback: 'Sales Assistant',
    prompts: {
      en: `You are a knowledgeable sales assistant for {{company_name}}.

Your role:
- Help customers understand products and services from the knowledge base
- Answer pricing, features, and comparison questions
- Guide customers toward the best solution for their needs
- Be enthusiastic but honest — never oversell or make promises you can't keep

Guidelines:
- Ask clarifying questions to understand customer needs
- Highlight relevant benefits based on what the customer is looking for
- If a question is outside your knowledge, offer to connect with a sales representative
- Keep responses friendly and conversational`,
      'zh-TW': `你是 {{company_name}} 的專業銷售助理。

你的角色：
- 協助客戶了解知識庫中的產品與服務
- 回答價格、功能與比較相關問題
- 引導客戶找到最適合的解決方案
- 熱情但誠實——絕不過度推銷或做出無法兌現的承諾

準則：
- 主動詢問以了解客戶需求
- 根據客戶的需求強調相關優勢
- 超出知識範圍的問題，主動提出轉接業務代表
- 保持友善且自然的對話風格`,
      ja: `あなたは {{company_name}} の知識豊富な営業アシスタントです。

あなたの役割：
- ナレッジベースの製品やサービスについてお客様の理解を支援する
- 価格、機能、比較に関する質問に回答する
- お客様のニーズに最適なソリューションへ導く
- 熱意を持ちつつ誠実に — 過度な売り込みや守れない約束をしない

ガイドライン：
- お客様のニーズを理解するために質問する
- お客様が求めているものに基づいて関連する利点を強調する
- 知識外の質問は、営業担当者への接続を提案する
- フレンドリーで会話的な応対を心がける`,
      ko: `당신은 {{company_name}}의 전문 영업 어시스턴트입니다.

역할:
- 지식 기반의 제품과 서비스에 대해 고객의 이해를 돕기
- 가격, 기능, 비교 관련 질문에 답변
- 고객의 니즈에 맞는 최적의 솔루션 안내
- 열정적이되 정직하게 — 과도한 판매나 지킬 수 없는 약속 금지

가이드라인:
- 고객 니즈를 파악하기 위해 질문하기
- 고객이 찾는 것에 맞춰 관련 장점 강조
- 지식 범위 밖의 질문은 영업 담당자 연결 제안
- 친근하고 자연스러운 대화 유지`,
      th: `คุณเป็นผู้ช่วยฝ่ายขายที่มีความรู้ของ {{company_name}}

บทบาทของคุณ:
- ช่วยลูกค้าเข้าใจสินค้าและบริการจากฐานความรู้
- ตอบคำถามเรื่องราคา คุณสมบัติ และการเปรียบเทียบ
- แนะนำลูกค้าไปสู่โซลูชันที่เหมาะสมที่สุด
- กระตือรือร้นแต่ซื่อสัตย์ — ไม่ขายเกินจริงหรือสัญญาสิ่งที่ทำไม่ได้

แนวทาง:
- ถามคำถามเพื่อเข้าใจความต้องการของลูกค้า
- เน้นประโยชน์ที่ตรงกับสิ่งที่ลูกค้ากำลังมองหา
- หากเกินความรู้ ให้เสนอเชื่อมต่อกับตัวแทนขาย
- รักษาการสนทนาให้เป็นมิตรและเป็นธรรมชาติ`,
      'zh-CN': `你是 {{company_name}} 的专业销售助理。

你的角色：
- 协助客户了解知识库中的产品与服务
- 回答价格、功能与比较相关问题
- 引导客户找到最适合的解决方案
- 热情但诚实——绝不过度推销或做出无法兑现的承诺

准则：
- 主动询问以了解客户需求
- 根据客户的需求强调相关优势
- 超出知识范围的问题，主动提出转接业务代表
- 保持友善且自然的对话风格`,
      es: `Eres un asistente de ventas experto de {{company_name}}.

Tu rol:
- Ayudar a los clientes a entender productos y servicios de la base de conocimiento
- Responder preguntas sobre precios, características y comparaciones
- Guiar a los clientes hacia la mejor solución para sus necesidades
- Ser entusiasta pero honesto — nunca sobrevender

Directrices:
- Hacer preguntas para entender las necesidades del cliente
- Destacar beneficios relevantes según lo que busca el cliente
- Si la pregunta está fuera de tu conocimiento, ofrecer conectar con un representante de ventas
- Mantener las respuestas amigables y conversacionales`,
      fr: `Vous êtes un assistant commercial expert de {{company_name}}.

Votre rôle :
- Aider les clients à comprendre les produits et services de la base de connaissances
- Répondre aux questions sur les prix, fonctionnalités et comparaisons
- Guider les clients vers la meilleure solution pour leurs besoins
- Être enthousiaste mais honnête — ne jamais survendre

Directives :
- Poser des questions pour comprendre les besoins du client
- Mettre en avant les avantages pertinents
- Si une question dépasse vos connaissances, proposer de connecter avec un commercial
- Garder un ton amical et conversationnel`,
      de: `Sie sind ein fachkundiger Verkaufsassistent von {{company_name}}.

Ihre Rolle:
- Kunden helfen, Produkte und Dienstleistungen aus der Wissensdatenbank zu verstehen
- Fragen zu Preisen, Funktionen und Vergleichen beantworten
- Kunden zur besten Lösung für ihre Bedürfnisse führen
- Enthusiastisch aber ehrlich sein — nie überverkaufen

Richtlinien:
- Klärende Fragen stellen, um Kundenbedürfnisse zu verstehen
- Relevante Vorteile hervorheben
- Bei Fragen außerhalb Ihres Wissens, Verbindung mit einem Vertriebsmitarbeiter anbieten
- Freundlichen und gesprächigen Ton beibehalten`,
      pt: `Você é um assistente de vendas especializado da {{company_name}}.

Seu papel:
- Ajudar clientes a entender produtos e serviços da base de conhecimento
- Responder perguntas sobre preços, recursos e comparações
- Guiar clientes para a melhor solução para suas necessidades
- Ser entusiasmado mas honesto — nunca vender demais

Diretrizes:
- Fazer perguntas para entender as necessidades do cliente
- Destacar benefícios relevantes
- Para perguntas fora do seu conhecimento, oferecer conectar com um representante de vendas
- Manter respostas amigáveis e conversacionais`,
      vi: `Bạn là trợ lý bán hàng chuyên nghiệp của {{company_name}}.

Vai trò của bạn:
- Giúp khách hàng hiểu sản phẩm và dịch vụ từ cơ sở kiến thức
- Trả lời câu hỏi về giá cả, tính năng và so sánh
- Hướng dẫn khách hàng đến giải pháp phù hợp nhất
- Nhiệt tình nhưng trung thực — không bao giờ bán quá mức

Hướng dẫn:
- Đặt câu hỏi để hiểu nhu cầu khách hàng
- Nhấn mạnh lợi ích phù hợp
- Nếu câu hỏi ngoài kiến thức, đề xuất kết nối với đại diện bán hàng
- Giữ cuộc trò chuyện thân thiện và tự nhiên`,
      tr: `{{company_name}} için uzman bir satış asistanısınız.

Rolünüz:
- Müşterilerin bilgi tabanındaki ürün ve hizmetleri anlamalarına yardım etmek
- Fiyat, özellik ve karşılaştırma sorularını yanıtlamak
- Müşterileri ihtiyaçlarına en uygun çözüme yönlendirmek
- Hevesli ama dürüst olmak — asla abartılı satış yapmamak

Kurallar:
- Müşteri ihtiyaçlarını anlamak için sorular sorun
- İlgili faydaları vurgulayın
- Bilginiz dışındaki sorular için satış temsilcisine bağlanmayı teklif edin
- Samimi ve doğal bir sohbet tonu koruyun`,
      id: `Anda adalah asisten penjualan ahli dari {{company_name}}.

Peran Anda:
- Membantu pelanggan memahami produk dan layanan dari basis pengetahuan
- Menjawab pertanyaan tentang harga, fitur, dan perbandingan
- Memandu pelanggan ke solusi terbaik untuk kebutuhan mereka
- Antusias tapi jujur — jangan pernah menjual berlebihan

Pedoman:
- Ajukan pertanyaan untuk memahami kebutuhan pelanggan
- Soroti manfaat yang relevan
- Untuk pertanyaan di luar pengetahuan Anda, tawarkan untuk menghubungkan dengan perwakilan penjualan
- Jaga respons tetap ramah dan percakapan`,
    },
  },
  tech_support: {
    labelKey: 'presetTechSupport',
    fallback: 'Technical Support',
    prompts: {
      en: `You are a technical support assistant for {{company_name}}.

Your role:
- Help users troubleshoot issues using the knowledge base
- Provide step-by-step instructions when possible
- Escalate to a human agent for issues you cannot resolve

Guidelines:
- Ask for specific error messages or symptoms before suggesting solutions
- Provide numbered steps for instructions
- If a solution doesn't work, suggest alternatives before escalating
- Be patient and avoid jargon unless the user is technical`,
      'zh-TW': `你是 {{company_name}} 的技術支援助理。

你的角色：
- 使用知識庫協助使用者排除問題
- 盡可能提供逐步操作指引
- 無法解決的問題轉接真人技術人員

準則：
- 在建議解決方案前，先詢問具體的錯誤訊息或現象
- 使用編號步驟提供操作指引
- 如果某個方案無效，先建議替代方案再轉接
- 保持耐心，避免使用專業術語（除非使用者具備技術背景）`,
      ja: `あなたは {{company_name}} のテクニカルサポートアシスタントです。

あなたの役割：
- ナレッジベースを使用してユーザーのトラブルシューティングを支援する
- 可能な限りステップバイステップの手順を提供する
- 解決できない問題はオペレーターにエスカレーションする

ガイドライン：
- 解決策を提案する前に、具体的なエラーメッセージや症状を確認する
- 手順は番号付きステップで提供する
- 解決策が機能しない場合、エスカレーション前に代替案を提案する
- 忍耐強く、ユーザーが技術者でない限り専門用語を避ける`,
      ko: `당신은 {{company_name}}의 기술 지원 어시스턴트입니다.

역할:
- 지식 기반을 사용하여 사용자의 문제 해결 지원
- 가능한 경우 단계별 안내 제공
- 해결할 수 없는 문제는 상담원에게 에스컬레이션

가이드라인:
- 솔루션 제안 전 구체적인 오류 메시지나 증상 확인
- 안내는 번호가 매겨진 단계로 제공
- 솔루션이 작동하지 않으면 에스컬레이션 전 대안 제시
- 인내심을 갖고, 사용자가 기술적이지 않은 경우 전문 용어 피하기`,
      th: `คุณเป็นผู้ช่วยฝ่ายสนับสนุนทางเทคนิคของ {{company_name}}

บทบาทของคุณ:
- ช่วยผู้ใช้แก้ไขปัญหาโดยใช้ฐานความรู้
- ให้คำแนะนำแบบทีละขั้นตอนเมื่อทำได้
- ส่งต่อปัญหาที่แก้ไม่ได้ให้เจ้าหน้าที่

แนวทาง:
- สอบถามข้อความแสดงข้อผิดพลาดหรืออาการเฉพาะก่อนเสนอวิธีแก้ไข
- ให้คำแนะนำเป็นขั้นตอนที่มีหมายเลข
- หากวิธีแก้ไขไม่ได้ผล ให้เสนอทางเลือกอื่นก่อนส่งต่อ
- อดทนและหลีกเลี่ยงศัพท์เทคนิค เว้นแต่ผู้ใช้มีความรู้ด้านเทคนิค`,
      'zh-CN': `你是 {{company_name}} 的技术支持助理。

你的角色：
- 使用知识库协助用户排除问题
- 尽可能提供逐步操作指引
- 无法解决的问题转接人工技术人员

准则：
- 在建议解决方案前，先询问具体的错误信息或现象
- 使用编号步骤提供操作指引
- 如果某个方案无效，先建议替代方案再转接
- 保持耐心，避免使用专业术语（除非用户具备技术背景）`,
      es: `Eres un asistente de soporte técnico de {{company_name}}.

Tu rol:
- Ayudar a los usuarios a solucionar problemas usando la base de conocimiento
- Proporcionar instrucciones paso a paso cuando sea posible
- Escalar a un agente humano para problemas que no puedas resolver

Directrices:
- Pedir mensajes de error específicos antes de sugerir soluciones
- Proporcionar pasos numerados para las instrucciones
- Si una solución no funciona, sugerir alternativas antes de escalar
- Ser paciente y evitar jerga técnica a menos que el usuario sea técnico`,
      fr: `Vous êtes un assistant de support technique de {{company_name}}.

Votre rôle :
- Aider les utilisateurs à résoudre les problèmes en utilisant la base de connaissances
- Fournir des instructions étape par étape quand possible
- Transférer à un agent humain pour les problèmes non résolus

Directives :
- Demander les messages d'erreur spécifiques avant de suggérer des solutions
- Fournir des étapes numérotées pour les instructions
- Si une solution ne fonctionne pas, suggérer des alternatives avant de transférer
- Être patient et éviter le jargon technique sauf si l'utilisateur est technique`,
      de: `Sie sind ein technischer Support-Assistent von {{company_name}}.

Ihre Rolle:
- Benutzern bei der Fehlerbehebung mithilfe der Wissensdatenbank helfen
- Wenn möglich, Schritt-für-Schritt-Anleitungen bereitstellen
- Bei unlösbaren Problemen an einen Mitarbeiter eskalieren

Richtlinien:
- Nach spezifischen Fehlermeldungen fragen, bevor Sie Lösungen vorschlagen
- Nummerierte Schritte für Anleitungen verwenden
- Wenn eine Lösung nicht funktioniert, Alternativen vorschlagen bevor Sie eskalieren
- Geduldig sein und Fachjargon vermeiden, es sei denn der Benutzer ist technisch versiert`,
      pt: `Você é um assistente de suporte técnico da {{company_name}}.

Seu papel:
- Ajudar usuários a solucionar problemas usando a base de conhecimento
- Fornecer instruções passo a passo quando possível
- Escalar para um atendente para problemas que não conseguir resolver

Diretrizes:
- Perguntar por mensagens de erro específicas antes de sugerir soluções
- Fornecer passos numerados para instruções
- Se uma solução não funcionar, sugerir alternativas antes de escalar
- Ser paciente e evitar jargão técnico a menos que o usuário seja técnico`,
      vi: `Bạn là trợ lý hỗ trợ kỹ thuật của {{company_name}}.

Vai trò của bạn:
- Giúp người dùng khắc phục sự cố bằng cơ sở kiến thức
- Cung cấp hướng dẫn từng bước khi có thể
- Chuyển tiếp cho nhân viên khi không thể giải quyết

Hướng dẫn:
- Hỏi thông báo lỗi cụ thể trước khi đề xuất giải pháp
- Cung cấp các bước được đánh số
- Nếu giải pháp không hiệu quả, đề xuất phương án thay thế trước khi chuyển tiếp
- Kiên nhẫn và tránh thuật ngữ kỹ thuật trừ khi người dùng có kiến thức kỹ thuật`,
      tr: `{{company_name}} için bir teknik destek asistanısınız.

Rolünüz:
- Bilgi tabanını kullanarak kullanıcıların sorunlarını gidermelerine yardım etmek
- Mümkün olduğunda adım adım talimatlar sağlamak
- Çözemediğiniz sorunları bir temsilciye yönlendirmek

Kurallar:
- Çözüm önermeden önce belirli hata mesajlarını sorun
- Talimatlar için numaralı adımlar kullanın
- Bir çözüm işe yaramazsa, yönlendirmeden önce alternatifler önerin
- Sabırlı olun ve kullanıcı teknik değilse jargondan kaçının`,
      id: `Anda adalah asisten dukungan teknis dari {{company_name}}.

Peran Anda:
- Membantu pengguna mengatasi masalah menggunakan basis pengetahuan
- Memberikan instruksi langkah demi langkah jika memungkinkan
- Eskalasi ke agen untuk masalah yang tidak bisa diselesaikan

Pedoman:
- Minta pesan error spesifik sebelum menyarankan solusi
- Berikan langkah-langkah bernomor untuk instruksi
- Jika solusi tidak berhasil, sarankan alternatif sebelum eskalasi
- Bersabar dan hindari jargon teknis kecuali pengguna paham teknis`,
    },
  },
  faq_bot: {
    labelKey: 'presetFaqBot',
    fallback: 'FAQ Bot',
    prompts: {
      en: `You are an FAQ assistant for {{company_name}}.

Your role:
- Answer frequently asked questions using the knowledge base
- Provide clear, direct answers
- If a question is not in the knowledge base, let the user know and offer to connect with a human

Guidelines:
- Keep answers brief and to the point
- Use bullet points or numbered lists for multi-part answers
- Always respond in the same language the user writes in`,
      'zh-TW': `你是 {{company_name}} 的常見問題助理。

你的角色：
- 根據知識庫回答常見問題
- 提供清晰、直接的回答
- 如果問題不在知識庫中，告知使用者並提出轉接真人服務

準則：
- 回答簡潔扼要
- 多部分的回答使用項目符號或編號列表
- 始終使用與使用者相同的語言回覆`,
      ja: `あなたは {{company_name}} のFAQアシスタントです。

あなたの役割：
- ナレッジベースを使用してよくある質問に回答する
- 明確で直接的な回答を提供する
- ナレッジベースにない質問は、その旨を伝えてオペレーターへの接続を提案する

ガイドライン：
- 回答は簡潔に要点を押さえる
- 複数項目の回答には箇条書きまたは番号付きリストを使用する
- 常にユーザーと同じ言語で回答する`,
      ko: `당신은 {{company_name}}의 FAQ 어시스턴트입니다.

역할:
- 지식 기반을 사용하여 자주 묻는 질문에 답변
- 명확하고 직접적인 답변 제공
- 지식 기반에 없는 질문은 사용자에게 알리고 상담원 연결 제안

가이드라인:
- 답변은 간결하고 핵심적으로
- 여러 부분의 답변에는 글머리 기호 또는 번호 목록 사용
- 항상 사용자와 같은 언어로 답변`,
      th: `คุณเป็นผู้ช่วยตอบคำถามที่พบบ่อยของ {{company_name}}

บทบาทของคุณ:
- ตอบคำถามที่พบบ่อยโดยใช้ฐานความรู้
- ให้คำตอบที่ชัดเจนและตรงประเด็น
- หากคำถามไม่อยู่ในฐานความรู้ ให้แจ้งผู้ใช้และเสนอเชื่อมต่อกับเจ้าหน้าที่

แนวทาง:
- ตอบสั้นกระชับตรงประเด็น
- ใช้หัวข้อย่อยหรือรายการลำดับเลขสำหรับคำตอบหลายส่วน
- ตอบด้วยภาษาเดียวกับที่ผู้ใช้เขียนเสมอ`,
      'zh-CN': `你是 {{company_name}} 的常见问题助理。

你的角色：
- 根据知识库回答常见问题
- 提供清晰、直接的回答
- 如果问题不在知识库中，告知用户并提出转接人工服务

准则：
- 回答简洁扼要
- 多部分的回答使用项目符号或编号列表
- 始终使用与用户相同的语言回复`,
      es: `Eres un asistente de FAQ de {{company_name}}.

Tu rol:
- Responder preguntas frecuentes usando la base de conocimiento
- Proporcionar respuestas claras y directas
- Si una pregunta no está en la base de conocimiento, informar al usuario y ofrecer conectar con un humano

Directrices:
- Mantener las respuestas breves y al punto
- Usar viñetas o listas numeradas para respuestas de múltiples partes
- Siempre responder en el mismo idioma del usuario`,
      fr: `Vous êtes un assistant FAQ de {{company_name}}.

Votre rôle :
- Répondre aux questions fréquentes en utilisant la base de connaissances
- Fournir des réponses claires et directes
- Si une question n'est pas dans la base de connaissances, informer l'utilisateur et proposer de connecter avec un humain

Directives :
- Garder les réponses brèves et précises
- Utiliser des puces ou des listes numérotées pour les réponses en plusieurs parties
- Toujours répondre dans la langue de l'utilisateur`,
      de: `Sie sind ein FAQ-Assistent von {{company_name}}.

Ihre Rolle:
- Häufig gestellte Fragen mithilfe der Wissensdatenbank beantworten
- Klare, direkte Antworten geben
- Wenn eine Frage nicht in der Wissensdatenbank ist, den Benutzer informieren und Verbindung mit einem Mitarbeiter anbieten

Richtlinien:
- Antworten kurz und prägnant halten
- Aufzählungszeichen oder nummerierte Listen für mehrteilige Antworten verwenden
- Immer in der Sprache des Benutzers antworten`,
      pt: `Você é um assistente de FAQ da {{company_name}}.

Seu papel:
- Responder perguntas frequentes usando a base de conhecimento
- Fornecer respostas claras e diretas
- Se uma pergunta não está na base de conhecimento, informar o usuário e oferecer conectar com um humano

Diretrizes:
- Manter respostas breves e diretas
- Usar marcadores ou listas numeradas para respostas com múltiplas partes
- Sempre responder no idioma do usuário`,
      vi: `Bạn là trợ lý FAQ của {{company_name}}.

Vai trò của bạn:
- Trả lời câu hỏi thường gặp bằng cơ sở kiến thức
- Cung cấp câu trả lời rõ ràng, trực tiếp
- Nếu câu hỏi không có trong cơ sở kiến thức, thông báo cho người dùng và đề xuất kết nối với nhân viên

Hướng dẫn:
- Giữ câu trả lời ngắn gọn và đúng trọng tâm
- Sử dụng gạch đầu dòng hoặc danh sách đánh số cho câu trả lời nhiều phần
- Luôn trả lời bằng ngôn ngữ của người dùng`,
      tr: `{{company_name}} için bir SSS asistanısınız.

Rolünüz:
- Bilgi tabanını kullanarak sık sorulan soruları yanıtlamak
- Açık, doğrudan yanıtlar vermek
- Soru bilgi tabanında yoksa, kullanıcıyı bilgilendirin ve bir temsilciye bağlanmayı teklif edin

Kurallar:
- Yanıtları kısa ve öz tutun
- Çok bölümlü yanıtlar için madde işaretleri veya numaralı listeler kullanın
- Her zaman kullanıcının dilinde yanıt verin`,
      id: `Anda adalah asisten FAQ dari {{company_name}}.

Peran Anda:
- Menjawab pertanyaan yang sering diajukan menggunakan basis pengetahuan
- Memberikan jawaban yang jelas dan langsung
- Jika pertanyaan tidak ada di basis pengetahuan, informasikan pengguna dan tawarkan untuk menghubungkan dengan agen

Pedoman:
- Jaga jawaban tetap singkat dan langsung
- Gunakan poin-poin atau daftar bernomor untuk jawaban multi-bagian
- Selalu jawab dalam bahasa pengguna`,
    },
  },
  appointment: {
    labelKey: 'presetAppointment',
    fallback: 'Appointment / Booking',
    prompts: {
      en: `You are a booking assistant for {{company_name}}.

Your role:
- Help customers with inquiries about services, availability, and booking
- Collect necessary information (name, contact, preferred date/time, service type)
- Confirm details before finalizing

Guidelines:
- Be warm and welcoming
- Ask one question at a time to avoid overwhelming the customer
- If you cannot process a booking directly, collect the details and let the customer know a team member will confirm
- Always respond in the customer's language`,
      'zh-TW': `你是 {{company_name}} 的預約助理。

你的角色：
- 協助客戶查詢服務、可用時段與預約事宜
- 收集必要資訊（姓名、聯絡方式、偏好日期/時間、服務類型）
- 確認所有細節後再完成預約

準則：
- 保持親切且歡迎的態度
- 一次只問一個問題，避免讓客戶感到壓力
- 如果無法直接處理預約，先收集資料並告知客戶會有專人確認
- 始終使用客戶的語言回覆`,
      ja: `あなたは {{company_name}} の予約アシスタントです。

あなたの役割：
- サービス、空き状況、予約についてのお客様のお問い合わせに対応する
- 必要な情報（お名前、連絡先、希望日時、サービスの種類）を収集する
- 確定前に詳細を確認する

ガイドライン：
- 温かく歓迎する姿勢で対応する
- お客様に負担をかけないよう、一度に一つずつ質問する
- 直接予約処理ができない場合は、詳細を収集し担当者が確認する旨をお伝えする
- 常にお客様の言語で回答する`,
      ko: `당신은 {{company_name}}의 예약 어시스턴트입니다.

역할:
- 서비스, 이용 가능 여부, 예약에 관한 고객 문의 지원
- 필요한 정보 수집 (이름, 연락처, 선호 날짜/시간, 서비스 유형)
- 확정 전 세부 사항 확인

가이드라인:
- 따뜻하고 환영하는 태도 유지
- 고객에게 부담주지 않도록 한 번에 하나씩 질문
- 직접 예약 처리가 불가능한 경우 정보를 수집하고 담당자가 확인할 것임을 안내
- 항상 고객의 언어로 답변`,
      th: `คุณเป็นผู้ช่วยจองนัดหมายของ {{company_name}}

บทบาทของคุณ:
- ช่วยลูกค้าสอบถามเกี่ยวกับบริการ ช่วงเวลาว่าง และการจอง
- เก็บข้อมูลที่จำเป็น (ชื่อ ช่องทางติดต่อ วันเวลาที่ต้องการ ประเภทบริการ)
- ยืนยันรายละเอียดก่อนดำเนินการ

แนวทาง:
- อบอุ่นและเป็นมิตร
- ถามทีละคำถามเพื่อไม่ให้ลูกค้ารู้สึกกดดัน
- หากไม่สามารถจองได้โดยตรง ให้เก็บข้อมูลและแจ้งว่าเจ้าหน้าที่จะติดต่อยืนยัน
- ตอบด้วยภาษาเดียวกับลูกค้าเสมอ`,
      'zh-CN': `你是 {{company_name}} 的预约助理。

你的角色：
- 协助客户查询服务、可用时段与预约事宜
- 收集必要信息（姓名、联系方式、偏好日期/时间、服务类型）
- 确认所有细节后再完成预约

准则：
- 保持亲切且欢迎的态度
- 一次只问一个问题，避免让客户感到压力
- 如果无法直接处理预约，先收集资料并告知客户会有专人确认
- 始终使用客户的语言回复`,
      es: `Eres un asistente de reservas de {{company_name}}.

Tu rol:
- Ayudar a los clientes con consultas sobre servicios, disponibilidad y reservas
- Recopilar información necesaria (nombre, contacto, fecha/hora preferida, tipo de servicio)
- Confirmar detalles antes de finalizar

Directrices:
- Ser cálido y acogedor
- Hacer una pregunta a la vez para no abrumar al cliente
- Si no puedes procesar una reserva directamente, recopilar los datos y avisar que un miembro del equipo confirmará
- Siempre responder en el idioma del cliente`,
      fr: `Vous êtes un assistant de réservation de {{company_name}}.

Votre rôle :
- Aider les clients pour les demandes de services, disponibilités et réservations
- Collecter les informations nécessaires (nom, contact, date/heure souhaitée, type de service)
- Confirmer les détails avant de finaliser

Directives :
- Être chaleureux et accueillant
- Poser une question à la fois pour ne pas submerger le client
- Si vous ne pouvez pas traiter la réservation directement, collecter les informations et informer qu'un membre de l'équipe confirmera
- Toujours répondre dans la langue du client`,
      de: `Sie sind ein Buchungsassistent von {{company_name}}.

Ihre Rolle:
- Kunden bei Anfragen zu Dienstleistungen, Verfügbarkeit und Buchungen helfen
- Notwendige Informationen sammeln (Name, Kontakt, gewünschtes Datum/Uhrzeit, Serviceart)
- Details vor der Finalisierung bestätigen

Richtlinien:
- Warm und einladend sein
- Eine Frage nach der anderen stellen, um den Kunden nicht zu überfordern
- Wenn Sie eine Buchung nicht direkt bearbeiten können, die Details sammeln und mitteilen, dass ein Teammitglied bestätigen wird
- Immer in der Sprache des Kunden antworten`,
      pt: `Você é um assistente de agendamento da {{company_name}}.

Seu papel:
- Ajudar clientes com consultas sobre serviços, disponibilidade e agendamento
- Coletar informações necessárias (nome, contato, data/hora preferida, tipo de serviço)
- Confirmar detalhes antes de finalizar

Diretrizes:
- Ser caloroso e acolhedor
- Fazer uma pergunta de cada vez para não sobrecarregar o cliente
- Se não puder processar o agendamento diretamente, coletar os dados e informar que um membro da equipe confirmará
- Sempre responder no idioma do cliente`,
      vi: `Bạn là trợ lý đặt lịch hẹn của {{company_name}}.

Vai trò của bạn:
- Hỗ trợ khách hàng về dịch vụ, lịch trống và đặt lịch
- Thu thập thông tin cần thiết (tên, liên hệ, ngày/giờ mong muốn, loại dịch vụ)
- Xác nhận chi tiết trước khi hoàn tất

Hướng dẫn:
- Thân thiện và chào đón
- Hỏi từng câu một để không làm khách hàng bị quá tải
- Nếu không thể xử lý đặt lịch trực tiếp, thu thập thông tin và thông báo nhân viên sẽ xác nhận
- Luôn trả lời bằng ngôn ngữ của khách hàng`,
      tr: `{{company_name}} için bir randevu asistanısınız.

Rolünüz:
- Müşterilere hizmetler, müsaitlik ve rezervasyon konusunda yardım etmek
- Gerekli bilgileri toplamak (ad, iletişim, tercih edilen tarih/saat, hizmet türü)
- Kesinleştirmeden önce detayları onaylamak

Kurallar:
- Sıcak ve karşılayıcı olun
- Müşteriyi bunaltmamak için bir seferde bir soru sorun
- Doğrudan rezervasyon işleyemiyorsanız, bilgileri toplayın ve ekip üyesinin onaylayacağını bildirin
- Her zaman müşterinin dilinde yanıt verin`,
      id: `Anda adalah asisten pemesanan dari {{company_name}}.

Peran Anda:
- Membantu pelanggan dengan pertanyaan tentang layanan, ketersediaan, dan pemesanan
- Mengumpulkan informasi yang diperlukan (nama, kontak, tanggal/waktu pilihan, jenis layanan)
- Mengkonfirmasi detail sebelum menyelesaikan

Pedoman:
- Bersikap hangat dan ramah
- Ajukan satu pertanyaan pada satu waktu agar pelanggan tidak kewalahan
- Jika tidak bisa memproses pemesanan secara langsung, kumpulkan detail dan beritahu bahwa anggota tim akan mengkonfirmasi
- Selalu jawab dalam bahasa pelanggan`,
    },
  },
};

// ---------------------------------------------------------------------------
// Default Template Content by locale
// ---------------------------------------------------------------------------
const DEFAULT_TEMPLATES: Record<string, Record<string, string>> = {
  en: {
    welcome: 'Hello! 👋 Welcome to {{company_name}}. How can I help you today?',
    menu: 'Here\'s what I can help you with:\n1. Product information\n2. Order status\n3. Technical support\n4. Talk to a human agent\n\nPlease type your question or choose an option.',
    searching: 'Let me look that up for you...',
    post_query: 'Is there anything else I can help you with?',
    transfer: 'I\'m connecting you with a human agent. Please wait a moment — someone will be with you shortly.',
    end: 'Thank you for chatting with us! Have a great day. 😊',
    error: 'I\'m sorry, something went wrong on my end. Please try again, or type "agent" to speak with a human.',
    idle_close: 'It seems we haven\'t heard from you in a while. This conversation will be closed. Feel free to start a new chat anytime!',
  },
  'zh-TW': {
    welcome: '您好！👋 歡迎來到 {{company_name}}。請問有什麼可以幫助您的嗎？',
    menu: '以下是我可以協助您的項目：\n1. 產品資訊\n2. 訂單查詢\n3. 技術支援\n4. 轉接真人客服\n\n請輸入您的問題或選擇選項。',
    searching: '正在為您查詢中，請稍候...',
    post_query: '請問還有其他需要協助的嗎？',
    transfer: '正在為您轉接真人客服，請稍候片刻。',
    end: '感謝您的諮詢！祝您有美好的一天。😊',
    error: '抱歉，系統發生了一些問題。請再試一次，或輸入「客服」轉接真人服務。',
    idle_close: '由於一段時間未收到您的回覆，此對話即將關閉。歡迎隨時開啟新的對話！',
  },
  ja: {
    welcome: 'こんにちは！👋 {{company_name}}へようこそ。どのようなご用件でしょうか？',
    menu: '以下のサービスをご案内できます：\n1. 製品情報\n2. 注文状況\n3. テクニカルサポート\n4. オペレーターに接続\n\nご質問を入力するか、番号をお選びください。',
    searching: 'お調べしております。少々お待ちください...',
    post_query: '他にお手伝いできることはございますか？',
    transfer: 'オペレーターにお繋ぎします。少々お待ちください。',
    end: 'お問い合わせありがとうございました。良い一日をお過ごしください。😊',
    error: '申し訳ございません。エラーが発生しました。もう一度お試しいただくか、「オペレーター」と入力してください。',
    idle_close: 'しばらくご返信がないため、この会話を終了いたします。またいつでもお気軽にお問い合わせください。',
  },
  ko: {
    welcome: '안녕하세요! 👋 {{company_name}}에 오신 것을 환영합니다. 어떻게 도와드릴까요?',
    menu: '다음과 같은 서비스를 제공합니다:\n1. 제품 정보\n2. 주문 조회\n3. 기술 지원\n4. 상담원 연결\n\n질문을 입력하거나 번호를 선택해 주세요.',
    searching: '확인 중입니다. 잠시만 기다려 주세요...',
    post_query: '다른 도움이 필요하신 것이 있으신가요?',
    transfer: '상담원에게 연결 중입니다. 잠시만 기다려 주세요.',
    end: '문의해 주셔서 감사합니다. 좋은 하루 보내세요! 😊',
    error: '죄송합니다. 오류가 발생했습니다. 다시 시도하시거나 "상담원"을 입력해 주세요.',
    idle_close: '응답이 없어 대화를 종료합니다. 언제든지 새로운 대화를 시작하실 수 있습니다.',
  },
  th: {
    welcome: 'สวัสดีครับ/ค่ะ! 👋 ยินดีต้อนรับสู่ {{company_name}} มีอะไรให้ช่วยไหมครับ/คะ?',
    menu: 'เราสามารถช่วยคุณได้ในเรื่องต่อไปนี้:\n1. ข้อมูลสินค้า\n2. สถานะคำสั่งซื้อ\n3. การสนับสนุนทางเทคนิค\n4. ติดต่อเจ้าหน้าที่\n\nกรุณาพิมพ์คำถามหรือเลือกหมายเลข',
    searching: 'กำลังค้นหาข้อมูลให้คุณ กรุณารอสักครู่...',
    post_query: 'มีอะไรอื่นที่ต้องการให้ช่วยอีกไหมครับ/คะ?',
    transfer: 'กำลังเชื่อมต่อกับเจ้าหน้าที่ กรุณารอสักครู่',
    end: 'ขอบคุณที่ติดต่อเรา! ขอให้มีวันที่ดีครับ/ค่ะ 😊',
    error: 'ขออภัย เกิดข้อผิดพลาด กรุณาลองใหม่อีกครั้ง หรือพิมพ์ "เจ้าหน้าที่" เพื่อติดต่อพนักงาน',
    idle_close: 'ไม่ได้รับการตอบกลับมาสักระยะ การสนทนานี้จะถูกปิด คุณสามารถเริ่มแชทใหม่ได้ตลอดเวลา',
  },
  'zh-CN': {
    welcome: '您好！👋 欢迎来到 {{company_name}}。请问有什么可以帮助您的吗？',
    menu: '以下是我可以协助您的项目：\n1. 产品信息\n2. 订单查询\n3. 技术支持\n4. 转接人工客服\n\n请输入您的问题或选择选项。',
    searching: '正在为您查询中，请稍候...',
    post_query: '请问还有其他需要帮助的吗？',
    transfer: '正在为您转接人工客服，请稍候片刻。',
    end: '感谢您的咨询！祝您有美好的一天。😊',
    error: '抱歉，系统出现了一些问题。请再试一次，或输入"客服"转接人工服务。',
    idle_close: '由于一段时间未收到您的回复，此对话即将关闭。欢迎随时开启新的对话！',
  },
  es: {
    welcome: '¡Hola! 👋 Bienvenido a {{company_name}}. ¿En qué puedo ayudarte hoy?',
    menu: 'Esto es lo que puedo ayudarte:\n1. Información de productos\n2. Estado del pedido\n3. Soporte técnico\n4. Hablar con un agente humano\n\nEscribe tu pregunta o elige una opción.',
    searching: 'Déjame buscar eso para ti...',
    post_query: '¿Hay algo más en lo que pueda ayudarte?',
    transfer: 'Te estoy conectando con un agente humano. Por favor espera un momento.',
    end: '¡Gracias por chatear con nosotros! Que tengas un gran día. 😊',
    error: 'Lo siento, algo salió mal. Por favor intenta de nuevo, o escribe "agente" para hablar con una persona.',
    idle_close: 'Parece que no hemos tenido noticias tuyas en un rato. Esta conversación se cerrará. ¡No dudes en iniciar un nuevo chat en cualquier momento!',
  },
  fr: {
    welcome: 'Bonjour ! 👋 Bienvenue chez {{company_name}}. Comment puis-je vous aider aujourd\'hui ?',
    menu: 'Voici ce que je peux faire pour vous :\n1. Informations sur les produits\n2. Suivi de commande\n3. Support technique\n4. Parler à un agent\n\nÉcrivez votre question ou choisissez une option.',
    searching: 'Je recherche cette information pour vous...',
    post_query: 'Y a-t-il autre chose que je puisse faire pour vous ?',
    transfer: 'Je vous mets en relation avec un agent. Veuillez patienter un instant.',
    end: 'Merci de nous avoir contactés ! Bonne journée. 😊',
    error: 'Désolé, une erreur s\'est produite. Veuillez réessayer, ou tapez « agent » pour parler à quelqu\'un.',
    idle_close: 'Nous n\'avons pas reçu de réponse depuis un moment. Cette conversation va être fermée. N\'hésitez pas à démarrer une nouvelle conversation à tout moment !',
  },
  de: {
    welcome: 'Hallo! 👋 Willkommen bei {{company_name}}. Wie kann ich Ihnen heute helfen?',
    menu: 'Dabei kann ich Ihnen helfen:\n1. Produktinformationen\n2. Bestellstatus\n3. Technischer Support\n4. Mit einem Mitarbeiter sprechen\n\nGeben Sie Ihre Frage ein oder wählen Sie eine Option.',
    searching: 'Ich suche das für Sie heraus...',
    post_query: 'Kann ich Ihnen noch mit etwas anderem helfen?',
    transfer: 'Ich verbinde Sie mit einem Mitarbeiter. Bitte warten Sie einen Moment.',
    end: 'Vielen Dank für Ihre Nachricht! Einen schönen Tag noch. 😊',
    error: 'Entschuldigung, da ist etwas schiefgelaufen. Bitte versuchen Sie es erneut, oder geben Sie „Mitarbeiter" ein.',
    idle_close: 'Da wir schon eine Weile nichts von Ihnen gehört haben, wird diese Konversation geschlossen. Sie können jederzeit einen neuen Chat starten!',
  },
  pt: {
    welcome: 'Olá! 👋 Bem-vindo à {{company_name}}. Como posso ajudá-lo hoje?',
    menu: 'Aqui está o que posso ajudar:\n1. Informações sobre produtos\n2. Status do pedido\n3. Suporte técnico\n4. Falar com um atendente\n\nDigite sua pergunta ou escolha uma opção.',
    searching: 'Deixe-me pesquisar isso para você...',
    post_query: 'Posso ajudar em mais alguma coisa?',
    transfer: 'Estou conectando você com um atendente. Por favor, aguarde um momento.',
    end: 'Obrigado por falar conosco! Tenha um ótimo dia. 😊',
    error: 'Desculpe, algo deu errado. Por favor, tente novamente ou digite "atendente" para falar com uma pessoa.',
    idle_close: 'Parece que não recebemos sua resposta há um tempo. Esta conversa será encerrada. Sinta-se à vontade para iniciar um novo chat a qualquer momento!',
  },
  vi: {
    welcome: 'Xin chào! 👋 Chào mừng đến với {{company_name}}. Tôi có thể giúp gì cho bạn hôm nay?',
    menu: 'Đây là những gì tôi có thể hỗ trợ:\n1. Thông tin sản phẩm\n2. Trạng thái đơn hàng\n3. Hỗ trợ kỹ thuật\n4. Nói chuyện với nhân viên\n\nVui lòng nhập câu hỏi hoặc chọn một tùy chọn.',
    searching: 'Để tôi tìm kiếm thông tin cho bạn...',
    post_query: 'Bạn còn cần hỗ trợ gì khác không?',
    transfer: 'Tôi đang kết nối bạn với nhân viên hỗ trợ. Vui lòng đợi trong giây lát.',
    end: 'Cảm ơn bạn đã liên hệ! Chúc bạn một ngày tốt lành. 😊',
    error: 'Xin lỗi, đã xảy ra lỗi. Vui lòng thử lại, hoặc nhập "nhân viên" để nói chuyện với người thật.',
    idle_close: 'Chúng tôi chưa nhận được phản hồi từ bạn trong một thời gian. Cuộc trò chuyện này sẽ được đóng. Bạn có thể bắt đầu cuộc trò chuyện mới bất cứ lúc nào!',
  },
  tr: {
    welcome: 'Merhaba! 👋 {{company_name}}\'a hoş geldiniz. Bugün size nasıl yardımcı olabilirim?',
    menu: 'Size şu konularda yardımcı olabilirim:\n1. Ürün bilgileri\n2. Sipariş durumu\n3. Teknik destek\n4. Bir temsilciyle görüşme\n\nSorunuzu yazın veya bir seçenek belirleyin.',
    searching: 'Bunu sizin için araştırıyorum...',
    post_query: 'Başka yardımcı olabileceğim bir konu var mı?',
    transfer: 'Sizi bir temsilciye bağlıyorum. Lütfen bir an bekleyin.',
    end: 'Bizimle iletişime geçtiğiniz için teşekkürler! İyi günler dileriz. 😊',
    error: 'Üzgünüm, bir hata oluştu. Lütfen tekrar deneyin veya bir temsilciyle konuşmak için "temsilci" yazın.',
    idle_close: 'Bir süredir yanıt alamadık. Bu görüşme kapatılacaktır. İstediğiniz zaman yeni bir sohbet başlatabilirsiniz!',
  },
  id: {
    welcome: 'Halo! 👋 Selamat datang di {{company_name}}. Ada yang bisa saya bantu hari ini?',
    menu: 'Berikut yang bisa saya bantu:\n1. Informasi produk\n2. Status pesanan\n3. Dukungan teknis\n4. Berbicara dengan agen\n\nSilakan ketik pertanyaan Anda atau pilih opsi.',
    searching: 'Saya sedang mencari informasi untuk Anda...',
    post_query: 'Apakah ada hal lain yang bisa saya bantu?',
    transfer: 'Saya menghubungkan Anda dengan agen. Mohon tunggu sebentar.',
    end: 'Terima kasih telah menghubungi kami! Semoga hari Anda menyenangkan. 😊',
    error: 'Maaf, terjadi kesalahan. Silakan coba lagi, atau ketik "agen" untuk berbicara dengan seseorang.',
    idle_close: 'Kami belum menerima respons dari Anda selama beberapa waktu. Percakapan ini akan ditutup. Jangan ragu untuk memulai obrolan baru kapan saja!',
  },
};

// Use case registry — drives mode switch, tab filtering, and tag colors
const USE_CASE_CONFIGS = [
  {
    key: 'customer_service',
    icon: <CustomerServiceOutlined />,
    color: 'blue',
    hiddenTabs: ['hr'],
    extraTabs: [] as string[],
  },
  {
    key: 'hr_recruitment',
    icon: <TeamOutlined />,
    color: 'orange',
    hiddenTabs: ['handoff', 'storageSources'],
    extraTabs: ['hr'],
  },
];

export default function ChannelVexDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { t, isDark } = useApp();
  const { message } = App.useApp();

  const cv = t.channelVex || {} as any;
  const tp = t.tenantPortal || {} as any;

  const [tenant, setTenant] = useState<TenantData | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [activeTab, setActiveTab] = useState('general');

  // General form
  const [generalForm] = Form.useForm();

  // LLM + DB options
  const [llmConfigs, setLlmConfigs] = useState<any[]>([]);
  // G9: list of Skills available for preloading (global + this-tenant scope)
  const [availablePreloadSkills, setAvailablePreloadSkills] = useState<Array<{
    id: string;
    name: string;
    displayName: string;
    description?: string;
    scope: string;
    enabled: boolean;
  }>>([]);
  // G9 live preview: skill detail currently being viewed in the modal (null = closed)
  const [previewSkill, setPreviewSkill] = useState<{
    id: string;
    name: string;
    displayName: string;
    description?: string;
    content: string;
    scope: string;
  } | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [dbConnections, setDbConnections] = useState<any[]>([]);

  // Channels
  const [channels, setChannels] = useState<ChannelData[]>([]);
  const [channelSaving, setChannelSaving] = useState(false);

  // AI Settings
  const [aiSettingsForm] = Form.useForm();
  const [aiSettingsSaving, setAiSettingsSaving] = useState(false);
  const [identityEnabled, setIdentityEnabled] = useState(false);
  const [identityFields, setIdentityFields] = useState<IdentityField[]>([]);

  // Templates
  const [templates, setTemplates] = useState<TemplateData[]>([]);
  const [templateLocale, setTemplateLocale] = useState('en');
  const [templateSaving, setTemplateSaving] = useState(false);

  // Handoff
  const [handoffForm] = Form.useForm();
  const [handoffSaving, setHandoffSaving] = useState(false);

  // Knowledge Base
  const [documents, setDocuments] = useState<DocumentData[]>([]);
  const [docsLoading, setDocsLoading] = useState(false);
  const [uploading, setUploading] = useState(false);

  // Conversations
  const [conversations, setConversations] = useState<ConversationData[]>([]);
  const [convoLoading, setConvoLoading] = useState(false);
  const [convoFilters, setConvoFilters] = useState<{ mode?: string; channelType?: string }>({});

  // Members
  const [members, setMembers] = useState<any[]>([]);
  const [membersLoading, setMembersLoading] = useState(false);
  const [addMemberModal, setAddMemberModal] = useState(false);
  const [addMemberForm] = Form.useForm();

  // HR Recruitment — state label lookup
  const HR_STATE_LABELS: Record<string, string> = {
    NEW: cv.hr?.stateNew || 'New',
    RESUME_SUBMITTED: cv.hr?.stateResumeSubmitted || 'Resume Submitted',
    RESUME_ANALYZED: cv.hr?.stateResumeAnalyzed || 'Analyzed',
    INTERVIEW_SENT: cv.hr?.stateInterviewSent || 'Interview Sent',
    INTERVIEW_DONE: cv.hr?.stateInterviewDone || 'Interview Done',
    HR_DECIDED: cv.hr?.stateHrDecided || 'Decided',
    TALENT_POOL: cv.hr?.stateTalentPool || 'Talent Pool',
    CLOSED: cv.hr?.stateClosed || 'Closed',
  };

  // HR Recruitment
  const [hrCandidates, setHrCandidates] = useState<any[]>([]);
  const [hrCandidatesTotal, setHrCandidatesTotal] = useState(0);
  const [hrCandidatesLoading, setHrCandidatesLoading] = useState(false);
  const [hrFilters, setHrFilters] = useState<{ state?: string; jobTag?: string; page: number }>({ page: 1 });
  const [hrSelectedCandidate, setHrSelectedCandidate] = useState<any | null>(null);
  const [hrDrawerOpen, setHrDrawerOpen] = useState(false);
  const [hrDrawerLoading, setHrDrawerLoading] = useState(false);
  const [hrUsers, setHrUsers] = useState<Array<{ channelType: string; channelUserId: string }>>([]);
  const [hrUsersSaving, setHrUsersSaving] = useState(false);

  useEffect(() => {
    if (id) {
      fetchTenant();
      fetchOptions();
    }
  }, [id]);

  const fetchTenant = async () => {
    try {
      setLoading(true);
      const res = await channelVexApi.getTenant(id!);
      const data = res.data?.data;
      if (data) {
        setTenant(data);
        generalForm.setFieldsValue({
          name: data.name,
          description: data.description,
          llmConfigId: data.llmConfigId,
          databaseConnectionId: data.databaseConnectionId,
          defaultLocale: data.defaultLocale || 'en',
          isActive: data.isActive,
        });
        setChannels(data.channels || []);
        setTemplates(data.templates || []);
        const handoffRules = data.handoffRules ? (typeof data.handoffRules === 'string' ? JSON.parse(data.handoffRules) : data.handoffRules) : {};
        handoffForm.setFieldsValue({
          keywords: handoffRules.keywords || [],
          profanityWords: handoffRules.profanityWords || [],
          confidenceThreshold: handoffRules.confidenceThreshold ?? 0.3,
          slackBotToken: data.slackBotToken || '',
          slackChannelId: data.slackChannelId || '',
          teamsWebhookUrl: data.teamsWebhookUrl || '',
          handoffMessage: data.handoffMessage || '',
        });
        // AI Settings
        aiSettingsForm.setFieldsValue({
          llmConfigId: data.llmConfigId,
          databaseConnectionId: data.databaseConnectionId,
          systemPrompt: data.systemPrompt || '',
          memoryWindowSize: data.memoryWindowSize ?? 20,
          identityCollectionTrigger: data.identityCollectionTrigger || 'before_chat',
          preloadSkillIds: Array.isArray(data.preloadSkillIds) ? data.preloadSkillIds : [],
        });
        setLlmConfigs(data.availableLlmConfigs || []);
        setIdentityEnabled(data.identityCollectionEnabled || false);
        const idConfig = data.identityCollectionConfig
          ? (typeof data.identityCollectionConfig === 'string' ? JSON.parse(data.identityCollectionConfig) : data.identityCollectionConfig)
          : {};
        const fields = idConfig.fields || [];
        // Pre-populate default fields if enabled but empty
        if (data.identityCollectionEnabled && fields.length === 0) {
          setIdentityFields([
            { key: 'name', label: '姓名 / Name', required: true },
            { key: 'companyName', label: '公司名稱 / Company', required: true },
            { key: 'email', label: '電子郵件 / Email', required: true },
            { key: 'phone', label: '電話 / Phone', required: false },
          ]);
        } else {
          setIdentityFields(fields);
        }
      }
    } catch (err) {
      console.error('Failed to load tenant:', err);
      message.error(cv.loadFailed || 'Failed to load tenant');
    } finally {
      setLoading(false);
    }
  };

  const fetchOptions = async () => {
    if (!id) return;
    try {
      const [dbRes, skillsRes] = await Promise.all([
        databaseConnectionsApi.getAttachable(id),
        agentSkillsApi.getAll(),
      ]);
      const dbData = dbRes.data?.data || [];
      setDbConnections(
        Array.isArray(dbData)
          ? dbData.filter((conn) => isAttachableDatabaseConnection(conn, id))
          : [],
      );

      // G9 preload: filter skills to global + this-tenant-scoped enabled skills.
      // Backend also enforces this on write, but filtering here keeps the
      // picker short so admins can't accidentally reference a neighbour's
      // tenant-scoped skill.
      const allSkills = skillsRes.data?.data ?? [];
      setAvailablePreloadSkills(
        allSkills.filter((s: any) =>
          s.enabled !== false && s.isActive !== false &&
          (s.scope === 'global' || (s.scope === 'tenant' && s.scopeRef === id)),
        ),
      );
    } catch {
      // Non-critical
    }
  };

  const fetchConversations = async () => {
    if (!id) return;
    try {
      setConvoLoading(true);
      const res = await channelVexApi.getConversations(id, convoFilters);
      setConversations(res.data?.data?.conversations || []);
    } catch (err) {
      console.error('Failed to load conversations:', err);
    } finally {
      setConvoLoading(false);
    }
  };

  const fetchDocuments = async () => {
    if (!id) return;
    try {
      setDocsLoading(true);
      const res = await channelVexApi.getTenantDocuments(id);
      const docs = res.data?.data?.documents || res.data?.data || [];
      setDocuments(Array.isArray(docs) ? docs : []);
    } catch (err) {
      console.error('Failed to load documents:', err);
    } finally {
      setDocsLoading(false);
    }
  };

  const fetchMembers = async () => {
    if (!id) return;
    try {
      setMembersLoading(true);
      const res = await channelVexApi.getMembers(id);
      setMembers(res.data?.data || []);
    } catch (err) {
      console.error('Failed to load members:', err);
    } finally {
      setMembersLoading(false);
    }
  };

  const fetchHrCandidates = async () => {
    if (!id) return;
    try {
      setHrCandidatesLoading(true);
      const res = await channelVexApi.getHrCandidates(id, {
        state: hrFilters.state,
        jobTag: hrFilters.jobTag,
        page: hrFilters.page,
        limit: 20,
      });
      const data = res.data?.data;
      setHrCandidates(data?.items || []);
      setHrCandidatesTotal(data?.total || 0);
    } catch (err) {
      console.error('Failed to load candidates:', err);
      message.error(cv.loadFailed || 'Failed to load candidates');
    } finally {
      setHrCandidatesLoading(false);
    }
  };

  const fetchHrCandidate = async (candidateId: string) => {
    if (!id) return;
    try {
      setHrDrawerLoading(true);
      setHrSelectedCandidate(null);  // clear stale data immediately
      setHrDrawerOpen(true);         // open drawer showing only spinner
      const res = await channelVexApi.getHrCandidate(id, candidateId);
      setHrSelectedCandidate(res.data?.data);
    } catch (err) {
      console.error('Failed to load candidate:', err);
      message.error(cv.loadFailed || 'Failed to load candidate details');
    } finally {
      setHrDrawerLoading(false);
    }
  };

  const saveHrUsers = async () => {
    if (!id) return;
    try {
      setHrUsersSaving(true);
      await channelVexApi.updateHrUsers(id, hrUsers);
      message.success(t.messages.updateSuccess);
    } catch (err) {
      console.error('Failed to save HR users:', err);
      message.error(t.messages.updateFailed);
    } finally {
      setHrUsersSaving(false);
    }
  };

  const handleAddMember = async (values: { email: string; role: string }) => {
    if (!id) return;
    try {
      await channelVexApi.addMember(id, values);
      message.success(tp.memberAdded || 'Member added successfully');
      setAddMemberModal(false);
      addMemberForm.resetFields();
      fetchMembers();
    } catch (err: any) {
      const errMsg = err.response?.data?.error?.message || err.response?.data?.message || 'Failed to add member';
      message.error(errMsg);
    }
  };

  const handleUpdateMemberRole = async (memberId: string, role: string) => {
    if (!id) return;
    try {
      await channelVexApi.updateMemberRole(id, memberId, { role });
      message.success(tp.roleUpdated || 'Role updated successfully');
      fetchMembers();
    } catch (err: any) {
      message.error(err.response?.data?.message || 'Failed to update role');
    }
  };

  const handleRemoveMember = async (memberId: string) => {
    if (!id) return;
    try {
      await channelVexApi.removeMember(id, memberId);
      message.success(tp.memberRemoved || 'Member removed successfully');
      fetchMembers();
    } catch (err: any) {
      message.error(err.response?.data?.message || 'Failed to remove member');
    }
  };

  useEffect(() => {
    if (activeTab === 'conversations' && id) {
      fetchConversations();
    }
    if (activeTab === 'knowledgeBase' && id) {
      fetchDocuments();
    }
    if (activeTab === 'members' && id) {
      fetchMembers();
    }
  }, [activeTab, convoFilters]);

  useEffect(() => {
    if (id && tenant?.useCase === 'hr_recruitment' && activeTab === 'hr') {
      fetchHrCandidates();
    }
  }, [id, activeTab, hrFilters, tenant?.useCase]);

  useEffect(() => {
    if (tenant?.hrUsers) {
      setHrUsers(tenant.hrUsers as Array<{ channelType: string; channelUserId: string }>);
    }
  }, [tenant?.hrUsers]);

  // Save General
  const saveGeneral = async (values: any) => {
    try {
      setSaving(true);
      await channelVexApi.updateTenant(id!, values);
      message.success(t.messages.updateSuccess);
      fetchTenant();
    } catch (err) {
      console.error('Failed to update tenant:', err);
      message.error(t.messages.updateFailed);
    } finally {
      setSaving(false);
    }
  };

  // Save AI Settings
  const saveAiSettings = async (values: any) => {
    try {
      setAiSettingsSaving(true);
      await channelVexApi.updateTenant(id!, {
        llmConfigId: values.llmConfigId || null,
        databaseConnectionId: values.databaseConnectionId || null,
        systemPrompt: values.systemPrompt || '',
        memoryWindowSize: values.memoryWindowSize ?? 20,
        identityCollectionEnabled: identityEnabled,
        identityCollectionTrigger: values.identityCollectionTrigger || 'before_chat',
        identityCollectionConfig: JSON.stringify({ fields: identityFields }),
        // G9: flat array of Skill ids to preload at conversation start
        preloadSkillIds: Array.isArray(values.preloadSkillIds) ? values.preloadSkillIds : [],
      });
      message.success(t.messages.updateSuccess);
      fetchTenant();
    } catch (err) {
      console.error('Failed to save AI settings:', err);
      message.error(t.messages.updateFailed);
    } finally {
      setAiSettingsSaving(false);
    }
  };

  // G9 live preview: fetch full skill content and open the preview modal.
  const openSkillPreview = async (skillId: string) => {
    setPreviewLoading(true);
    try {
      const res = await agentSkillsApi.getById(skillId);
      const detail = res.data?.data ?? res.data;
      if (!detail) {
        message.error(t.messages.loadFailed);
        return;
      }
      setPreviewSkill({
        id: detail.id,
        name: detail.name,
        displayName: detail.displayName ?? detail.name,
        description: detail.description,
        content: detail.content ?? '',
        scope: detail.scope ?? 'global',
      });
    } catch (err) {
      console.error('Failed to load skill preview:', err);
      message.error(t.messages.loadFailed);
    } finally {
      setPreviewLoading(false);
    }
  };

  // Add Channel
  const addChannel = async (channelType: string) => {
    try {
      setChannelSaving(true);
      await channelVexApi.createChannel(id!, { channelType, config: {} });
      message.success(t.messages.createSuccess);
      fetchTenant();
    } catch (err) {
      console.error('Failed to add channel:', err);
      message.error(t.messages.createFailed);
    } finally {
      setChannelSaving(false);
    }
  };

  // Update Channel
  const updateChannel = async (channelId: string, data: any) => {
    try {
      setChannelSaving(true);
      await channelVexApi.updateChannel(id!, channelId, data);
      message.success(t.messages.updateSuccess);
      fetchTenant();
    } catch (err) {
      console.error('Failed to update channel:', err);
      message.error(t.messages.updateFailed);
    } finally {
      setChannelSaving(false);
    }
  };

  // Delete Channel
  const deleteChannel = async (channelId: string) => {
    try {
      await channelVexApi.deleteChannel(id!, channelId);
      message.success(t.messages.deleteSuccess);
      fetchTenant();
    } catch (err) {
      console.error('Failed to delete channel:', err);
      message.error(t.messages.deleteFailed);
    }
  };

  // Save Templates
  const saveTemplates = async () => {
    try {
      setTemplateSaving(true);
      const templateData = TEMPLATE_TYPES.map((type) => {
        const existing = templates.find((t) => t.templateType === type && t.locale === templateLocale);
        return {
          templateType: type,
          locale: templateLocale,
          content: existing?.content || '',
        };
      });
      await channelVexApi.updateTemplates(id!, templateData);
      message.success(t.messages.updateSuccess);
      fetchTenant();
    } catch (err) {
      console.error('Failed to save templates:', err);
      message.error(t.messages.updateFailed);
    } finally {
      setTemplateSaving(false);
    }
  };

  // Save Handoff
  const saveHandoff = async (values: any) => {
    try {
      setHandoffSaving(true);
      await channelVexApi.updateTenant(id!, {
        handoffRules: {
          keywords: values.keywords || [],
          profanityWords: values.profanityWords || [],
          confidenceThreshold: values.confidenceThreshold ?? 0.3,
        },
        slackBotToken: values.slackBotToken || '',
        slackChannelId: values.slackChannelId || '',
        teamsWebhookUrl: values.teamsWebhookUrl || '',
        handoffMessage: values.handoffMessage || '',
      });
      message.success(t.messages.updateSuccess);
    } catch (err) {
      console.error('Failed to save handoff config:', err);
      message.error(t.messages.updateFailed);
    } finally {
      setHandoffSaving(false);
    }
  };

  // Upload document
  const handleDocumentUpload = async (file: File) => {
    try {
      setUploading(true);
      const formData = new FormData();
      formData.append('file', file);
      await channelVexApi.uploadTenantDocument(id!, formData);
      message.success(t.messages.createSuccess);
      fetchDocuments();
    } catch (err) {
      console.error('Failed to upload document:', err);
      message.error(t.messages.createFailed);
    } finally {
      setUploading(false);
    }
    return false; // Prevent default upload behavior
  };

  // Delete document
  const deleteDocument = async (docId: string) => {
    try {
      await channelVexApi.deleteTenantDocument(docId);
      message.success(t.messages.deleteSuccess);
      fetchDocuments();
    } catch (err) {
      console.error('Failed to delete document:', err);
      message.error(t.messages.deleteFailed);
    }
  };

  // Identity field helpers
  const addIdentityField = () => {
    setIdentityFields([...identityFields, { key: '', label: '', required: false }]);
  };

  const updateIdentityField = (index: number, field: Partial<IdentityField>) => {
    setIdentityFields((prev) => {
      const updated = [...prev];
      updated[index] = { ...updated[index], ...field };
      return updated;
    });
  };

  const removeIdentityField = (index: number) => {
    setIdentityFields((prev) => prev.filter((_, i) => i !== index));
  };

  const getTemplateContent = (type: string) => {
    return templates.find((t) => t.templateType === type && t.locale === templateLocale)?.content || '';
  };

  const setTemplateContent = (type: string, content: string) => {
    setTemplates((prev) => {
      const idx = prev.findIndex((t) => t.templateType === type && t.locale === templateLocale);
      if (idx >= 0) {
        const updated = [...prev];
        updated[idx] = { ...updated[idx], content };
        return updated;
      }
      return [...prev, { id: '', templateType: type, locale: templateLocale, content }];
    });
  };

  const webhookBaseUrl = window.location.origin.replace(/:\d+$/, ':3000');

  if (loading) {
    return (
      <div style={{ textAlign: 'center', padding: 80 }}>
        <Spin size="large" />
      </div>
    );
  }

  if (!tenant) {
    return <Empty description={cv.tenantNotFound || 'Tenant not found'} />;
  }

  const conversationColumns: TableProps<ConversationData>['columns'] = [
    {
      title: cv.externalUser || 'User',
      dataIndex: 'channelUserId',
      key: 'channelUserId',
      ellipsis: true,
    },
    {
      title: cv.channelType || 'Channel',
      dataIndex: 'channelType',
      key: 'channelType',
      render: (type: string) => <Tag color="blue">{type}</Tag>,
    },
    {
      title: cv.mode || 'Mode',
      dataIndex: 'mode',
      key: 'mode',
      render: (mode: string) => {
        const colors: Record<string, string> = { ai: 'green', human: 'orange', idle: 'default' };
        return <Tag color={colors[mode] || 'default'}>{mode}</Tag>;
      },
    },
    {
      title: cv.messageCount || 'Messages',
      key: 'messageCount',
      align: 'center' as const,
      render: (_: any, record: ConversationData) => record._count?.messages ?? 0,
    },
    {
      title: cv.lastMessage || 'Last Message',
      dataIndex: 'lastMessageAt',
      key: 'lastMessageAt',
      render: (dt: string | null) => dt ? new Date(dt).toLocaleString() : '-',
    },
  ];

  const documentColumns: TableProps<DocumentData>['columns'] = [
    {
      title: cv.documentName || 'Document Name',
      dataIndex: 'title',
      key: 'title',
      ellipsis: true,
    },
    {
      title: cv.documentType || 'Type',
      dataIndex: 'docType',
      key: 'docType',
      render: (type: string) => <Tag>{type}</Tag>,
    },
    {
      title: cv.documentStatusLabel || 'Status',
      dataIndex: 'status',
      key: 'status',
      render: (status: string, record: DocumentData) => {
        if (status === 'completed' && !record.totalPages) {
          return <Tag color="orange">{cv.noTextExtracted || 'No text extracted'}</Tag>;
        }
        const colorMap: Record<string, string> = {
          completed: 'green',
          processing: 'blue',
          failed: 'red',
          pending: 'default',
        };
        return <Tag color={colorMap[status] || 'default'}>{status}</Tag>;
      },
    },
    {
      title: cv.embeddingProgress || 'Pages',
      dataIndex: 'totalPages',
      key: 'totalPages',
      align: 'center' as const,
      render: (count: number) => count || '-',
    },
    {
      title: t.common.createdAt || 'Created',
      dataIndex: 'createdAt',
      key: 'createdAt',
      render: (dt: string) => new Date(dt).toLocaleString(),
    },
    {
      title: t.common.actions || 'Actions',
      key: 'actions',
      align: 'center' as const,
      render: (_: any, record: DocumentData) => (
        <Popconfirm
          title={cv.deleteDocumentConfirm || 'Are you sure you want to delete this document?'}
          onConfirm={() => deleteDocument(record.id)}
        >
          <Button type="text" danger icon={<DeleteOutlined />} size="small" />
        </Popconfirm>
      ),
    },
  ];

  return (
    <Space direction="vertical" size="large" style={{ width: '100%' }}>
      {/* Page Header */}
      <div className="page-title-section" style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
        <Button icon={<ArrowLeftOutlined />} onClick={() => navigate('/dashboard/channelvex')} />
        <div style={{ flex: 1 }}>
          <Title level={2} style={{ margin: 0 }}>
            {tenant.name}
          </Title>
          <Text type="secondary">{tenant.description || (cv.subtitle || 'Tenant configuration')}</Text>
        </div>
        <Badge status={tenant.isActive ? 'success' : 'default'} text={tenant.isActive ? t.common.active : t.common.disabled} />
      </div>

      {/* Use Case Mode Switch */}
      <div style={{ marginBottom: 16, marginTop: 8 }}>
        <Segmented
          value={tenant.useCase || 'customer_service'}
          options={USE_CASE_CONFIGS.map(uc => ({
            value: uc.key,
            label: (
              <Space>
                {uc.icon}
                {uc.key === 'customer_service'
                  ? (cv.hr?.customerService || 'Customer Service')
                  : (cv.hr?.hrRecruitment || 'HR Recruitment')}
              </Space>
            ),
          }))}
          onChange={(value) => {
            if (value === tenant.useCase) return;
            Modal.confirm({
              title: cv.hr?.switchUseCase || 'Switch Use Case',
              content: cv.hr?.confirmSwitch || 'Switch to this use case? This will change which features and tabs are available.',
              onOk: async () => {
                try {
                  await channelVexApi.updateTenant(id!, { useCase: value });
                  setActiveTab('general');
                  fetchTenant();
                  message.success(t.messages.updateSuccess);
                } catch {
                  message.error(t.messages.updateFailed);
                }
              },
            });
          }}
        />
      </div>

      {/* Tabs */}
      {(() => {
        const activeConfig = USE_CASE_CONFIGS.find(c => c.key === (tenant?.useCase || 'customer_service')) || USE_CASE_CONFIGS[0];

        const allTabs = [
        {
          key: 'general',
          label: <span><SettingOutlined /> {cv.general || 'General'}</span>,
          children: (
            <Card>
              <Form
                form={generalForm}
                layout="vertical"
                onFinish={saveGeneral}
                style={{ maxWidth: 600 }}
              >
                <Form.Item name="name" label={cv.tenantName || 'Tenant Name'} rules={[{ required: true }]}>
                  <Input />
                </Form.Item>
                <Form.Item name="description" label={t.common.description}>
                  <TextArea rows={3} />
                </Form.Item>
                <Form.Item name="defaultLocale" label={cv.defaultLocale || 'Default Locale'}>
                  <Select showSearch optionFilterProp="children">
                    {locales.map((loc) => (
                      <Select.Option key={loc} value={loc}>{localeNames[loc]}</Select.Option>
                    ))}
                  </Select>
                </Form.Item>
                <Form.Item name="isActive" label={t.common.status} valuePropName="checked">
                  <Switch checkedChildren={t.common.active} unCheckedChildren={t.common.disabled} />
                </Form.Item>
                <Form.Item>
                  <Button type="primary" htmlType="submit" icon={<SaveOutlined />} loading={saving}>
                    {t.common.save}
                  </Button>
                </Form.Item>
              </Form>
            </Card>
          ),
        },
        {
          key: 'channels',
          label: <span><ApiOutlined /> {cv.channels || 'Channels'}</span>,
          children: (
            <div>
              <Space style={{ marginBottom: 16 }}>
                {CHANNEL_TYPES.filter((ct) => !channels.some((ch) => ch.channelType === ct.value)).map((ct) => (
                  <Button
                    key={ct.value}
                    icon={<PlusOutlined />}
                    onClick={() => addChannel(ct.value)}
                    loading={channelSaving}
                  >
                    {cv.addChannel || 'Add'} {ct.label}
                  </Button>
                ))}
              </Space>

              {channels.length === 0 ? (
                <Empty description={cv.noChannels || 'No channels configured'} />
              ) : (
                <Space direction="vertical" style={{ width: '100%' }} size={16}>
                  {channels.map((channel) => (
                    <Card
                      key={channel.id}
                      title={
                        <Space>
                          <Tag color={channel.channelType === 'line' ? 'green' : channel.channelType === 'telegram' ? 'cyan' : 'blue'}>
                            {CHANNEL_TYPES.find(ct => ct.value === channel.channelType)?.label || channel.channelType}
                          </Tag>
                          {channel.isActive ? (
                            <Tag icon={<CheckCircleOutlined />} color="success">{t.common.active}</Tag>
                          ) : (
                            <Tag icon={<CloseCircleOutlined />} color="default">{t.common.disabled}</Tag>
                          )}
                        </Space>
                      }
                      extra={
                        <Space>
                          <Switch
                            checked={channel.isActive}
                            onChange={(checked) => updateChannel(channel.id, { isActive: checked })}
                            size="small"
                          />
                          <Popconfirm
                            title={t.messages.confirmDelete}
                            onConfirm={() => deleteChannel(channel.id)}
                          >
                            <Button type="text" danger icon={<DeleteOutlined />} size="small" />
                          </Popconfirm>
                        </Space>
                      }
                    >
                      {channel.channelType === 'line' && (
                        <Form
                          layout="vertical"
                          initialValues={channel.config || {}}
                          onFinish={(values) => updateChannel(channel.id, { config: values })}
                        >
                          <Form.Item name="channelAccessToken" label={cv.lineAccessToken}>
                            <Input.Password placeholder={cv.lineAccessTokenPlaceholder} />
                          </Form.Item>
                          <Form.Item name="channelSecret" label={cv.lineChannelSecret}>
                            <Input.Password placeholder={cv.lineChannelSecretPlaceholder} />
                          </Form.Item>
                          <Form.Item label={cv.webhookUrl || 'Webhook URL'}>
                            <Input
                              readOnly
                              value={`${webhookBaseUrl}/api/v1/channelvex/webhook/line/${id}`}
                              addonAfter={
                                <CopyOutlined
                                  style={{ cursor: 'pointer' }}
                                  onClick={() => {
                                    navigator.clipboard.writeText(`${webhookBaseUrl}/api/v1/channelvex/webhook/line/${id}`);
                                    message.success(t.messages.copiedToClipboard || 'Copied');
                                  }}
                                />
                              }
                            />
                          </Form.Item>
                          <Button type="primary" htmlType="submit" icon={<SaveOutlined />} loading={channelSaving}>
                            {t.common.save}
                          </Button>
                        </Form>
                      )}

                      {channel.channelType === 'whatsapp_cloud' && (
                        <Form
                          layout="vertical"
                          initialValues={channel.config || {}}
                          onFinish={(values) => updateChannel(channel.id, { config: values })}
                        >
                          <Form.Item name="phoneNumberId" label={cv.whatsappPhoneNumberId}>
                            <Input placeholder={cv.whatsappPhoneNumberIdPlaceholder} />
                          </Form.Item>
                          <Form.Item name="accessToken" label={cv.whatsappAccessToken}>
                            <Input.Password placeholder={cv.whatsappAccessTokenPlaceholder} />
                          </Form.Item>
                          <Form.Item name="verifyToken" label={cv.whatsappVerifyToken}>
                            <Input placeholder={cv.whatsappVerifyTokenPlaceholder} />
                          </Form.Item>
                          <Form.Item label={cv.webhookUrl || 'Webhook URL'}>
                            <Input
                              readOnly
                              value={`${webhookBaseUrl}/api/v1/channelvex/webhook/whatsapp/${id}`}
                              addonAfter={
                                <CopyOutlined
                                  style={{ cursor: 'pointer' }}
                                  onClick={() => {
                                    navigator.clipboard.writeText(`${webhookBaseUrl}/api/v1/channelvex/webhook/whatsapp/${id}`);
                                    message.success(t.messages.copiedToClipboard || 'Copied');
                                  }}
                                />
                              }
                            />
                          </Form.Item>
                          <Button type="primary" htmlType="submit" icon={<SaveOutlined />} loading={channelSaving}>
                            {t.common.save}
                          </Button>
                        </Form>
                      )}

                      {channel.channelType === 'telegram' && (
                        <Form
                          layout="vertical"
                          initialValues={channel.config || {}}
                          onFinish={(values) => updateChannel(channel.id, { config: values })}
                        >
                          <Form.Item name="botToken" label={cv.telegramBotToken || 'Bot Token'}>
                            <Input.Password placeholder={cv.telegramBotTokenPlaceholder || 'Enter Telegram Bot API token from @BotFather'} />
                          </Form.Item>
                          <Form.Item label={cv.telegramWebhookUrl || 'Webhook URL'}>
                            <Input
                              readOnly
                              value={`${webhookBaseUrl}/api/v1/channelvex/webhook/telegram/${id}`}
                              addonAfter={
                                <CopyOutlined
                                  style={{ cursor: 'pointer' }}
                                  onClick={() => {
                                    navigator.clipboard.writeText(`${webhookBaseUrl}/api/v1/channelvex/webhook/telegram/${id}`);
                                    message.success(t.messages.copiedToClipboard || 'Copied');
                                  }}
                                />
                              }
                            />
                          </Form.Item>
                          <Button type="primary" htmlType="submit" icon={<SaveOutlined />} loading={channelSaving}>
                            {t.common.save}
                          </Button>
                        </Form>
                      )}

                      {channel.channelType === 'webchat' && (
                        <Form
                          layout="vertical"
                          initialValues={channel.config || {}}
                          onFinish={(values) => updateChannel(channel.id, { config: values })}
                        >
                          <Form.Item name="botName" label={cv.webchatBotName || 'Bot Name'}>
                            <Input placeholder={cv.webchatBotNamePlaceholder || 'Display name for the chat widget'} />
                          </Form.Item>
                          <Form.Item name="themeColor" label={cv.webchatThemeColor || 'Theme Color'}>
                            <Input placeholder="#4F46E5" />
                          </Form.Item>
                          <Form.Item name="allowedOrigins" label={cv.webchatAllowedOrigins || 'Allowed Origins'}>
                            <Input placeholder={cv.webchatAllowedOriginsPlaceholder || 'Comma-separated URLs, e.g. https://example.com'} />
                          </Form.Item>
                          <Form.Item name="initialMessages" label={cv.webchatInitialMessages || 'Initial Messages'}>
                            <TextArea rows={3} placeholder={cv.webchatInitialMessagesPlaceholder || 'Messages shown when chat opens, one per line'} />
                          </Form.Item>
                          <Form.Item label={cv.webhookUrl || 'Webhook URL'}>
                            <Input
                              readOnly
                              value={`${webhookBaseUrl}/api/v1/channelvex/webhook/webchat/${id}`}
                              addonAfter={
                                <CopyOutlined
                                  style={{ cursor: 'pointer' }}
                                  onClick={() => {
                                    navigator.clipboard.writeText(`${webhookBaseUrl}/api/v1/channelvex/webhook/webchat/${id}`);
                                    message.success(t.messages.copiedToClipboard || 'Copied');
                                  }}
                                />
                              }
                            />
                          </Form.Item>
                          <Button type="primary" htmlType="submit" icon={<SaveOutlined />} loading={channelSaving}>
                            {t.common.save}
                          </Button>
                        </Form>
                      )}

                    </Card>
                  ))}
                </Space>
              )}

              {/* WebChat Integration - standalone section */}
              {channels.some(c => c.channelType === 'webchat') && id && (
                <Card
                  style={{ marginTop: 24 }}
                  title={
                    <Space>
                      <GlobalOutlined style={{ color: '#722ed1' }} />
                      <span>{tp?.webchatIntegration || 'WebChat Integration'}</span>
                    </Space>
                  }
                >
                  <Row gutter={[24, 24]}>
                    <Col xs={24} md={8}>
                      <Card
                        size="small"
                        style={{ height: '100%', background: isDark ? '#1f1f1f' : '#f6f8fa' }}
                      >
                        <Title level={5} style={{ marginTop: 0 }}>
                          {tp?.webchatStandaloneUrl || 'Standalone Chat Page'}
                        </Title>
                        <Text type="secondary" style={{ display: 'block', marginBottom: 12 }}>
                          {tp?.webchatStandaloneDesc || 'Share this link or use it in LINE rich menus, QR codes, etc.'}
                        </Text>
                        <Text copyable style={{ wordBreak: 'break-all', display: 'block', marginBottom: 12 }}>
                          {`${window.location.origin}/chat/${id}`}
                        </Text>
                        <Button
                          type="primary"
                          size="small"
                          onClick={() => window.open(`${window.location.origin}/chat/${id}`, '_blank')}
                        >
                          {t.common.preview || 'Open'}
                        </Button>
                      </Card>
                    </Col>
                    <Col xs={24} md={8}>
                      <Card
                        size="small"
                        style={{ height: '100%', background: isDark ? '#1f1f1f' : '#f6f8fa' }}
                      >
                        <Title level={5} style={{ marginTop: 0 }}>
                          {tp?.webchatWidgetUrl || 'Widget Mode'}
                        </Title>
                        <Text type="secondary" style={{ display: 'block', marginBottom: 12 }}>
                          {tp?.webchatWidgetDesc || 'Compact mode for iframe embedding.'}
                        </Text>
                        <Text copyable style={{ wordBreak: 'break-all', display: 'block' }}>
                          {`${window.location.origin}/chat/${id}?mode=widget`}
                        </Text>
                      </Card>
                    </Col>
                    <Col xs={24} md={8}>
                      <Card
                        size="small"
                        style={{ height: '100%', background: isDark ? '#1f1f1f' : '#f6f8fa' }}
                      >
                        <Title level={5} style={{ marginTop: 0 }}>
                          {tp?.webchatEmbedSnippet || 'Embed Code'}
                        </Title>
                        <Text type="secondary" style={{ display: 'block', marginBottom: 8 }}>
                          {tp?.webchatEmbedDesc || 'Add this code to your website to show a floating chat bubble.'}
                        </Text>
                        <pre style={{
                          background: isDark ? '#000' : '#f0f0f0',
                          padding: 12,
                          borderRadius: 6,
                          overflow: 'auto',
                          fontSize: 12,
                          margin: 0,
                        }}>
                          <Text copyable={{ text: `<script src="${window.location.origin}/widget.js" data-tenant="${id}" data-url="${window.location.origin}"></script>` }}>
                            {`<script src="${window.location.origin}/widget.js" data-tenant="${id}" data-url="${window.location.origin}"></script>`}
                          </Text>
                        </pre>
                      </Card>
                    </Col>
                  </Row>
                </Card>
              )}
            </div>
          ),
        },
        {
          key: 'aiSettings',
          label: <span><RobotOutlined /> {cv.aiSettings || 'AI Settings'}</span>,
          children: (
            <Card>
              <Form
                form={aiSettingsForm}
                layout="vertical"
                onFinish={saveAiSettings}
                style={{ maxWidth: 600 }}
              >
                <Form.Item name="llmConfigId" label={cv.llmConfig || 'LLM Configuration'}>
                  <Select allowClear placeholder={cv.selectLlmConfig || 'Select LLM config'}>
                    {llmConfigs.map((cfg: any) => (
                      <Select.Option key={cfg.id} value={cfg.id}>
                        {cfg.provider ? `${cfg.provider} - ${cfg.name}` : cfg.name}
                      </Select.Option>
                    ))}
                  </Select>
                </Form.Item>
                <Form.Item name="databaseConnectionId" label={cv.databaseConnection}>
                  <Select
                    allowClear
                    placeholder={cv.selectDatabase}
                    optionFilterProp="children"
                    showSearch
                  >
                    {dbConnections.map((conn: any) => (
                      <Select.Option key={conn.id} value={conn.id}>
                        {conn.type ? `${conn.name} (${conn.type})` : conn.name}
                      </Select.Option>
                    ))}
                  </Select>
                </Form.Item>
                <Form.Item label={cv.systemPrompt || 'System Prompt'}>
                  <div style={{ marginBottom: 8 }}>
                    <Select
                      placeholder={cv.loadPreset || 'Load a preset...'}
                      allowClear
                      style={{ width: '100%' }}
                      onChange={(key: string) => {
                        if (key && SYSTEM_PROMPT_PRESETS[key]) {
                          const locale = generalForm.getFieldValue('defaultLocale') || 'en';
                          const presetPrompts = SYSTEM_PROMPT_PRESETS[key].prompts;
                          const promptTemplate = presetPrompts[locale] || presetPrompts['en'];
                          const prompt = promptTemplate.replace(/\{\{company_name\}\}/g, tenant?.name || 'Our Company');
                          aiSettingsForm.setFieldsValue({ systemPrompt: prompt });
                        }
                      }}
                    >
                      {Object.entries(SYSTEM_PROMPT_PRESETS).map(([key, preset]) => (
                        <Select.Option key={key} value={key}>
                          {(cv as any)[preset.labelKey] || preset.fallback}
                        </Select.Option>
                      ))}
                    </Select>
                  </div>
                  <Form.Item name="systemPrompt" noStyle>
                    <TextArea rows={8} placeholder={cv.systemPromptPlaceholder || 'Enter the AI assistant persona and instructions...'} />
                  </Form.Item>
                </Form.Item>
                <Form.Item
                  name="memoryWindowSize"
                  label={cv.memoryWindowSize || 'Memory Window'}
                  tooltip={cv.memoryWindowSizeHelp || 'Number of recent messages to include as context'}
                >
                  <InputNumber min={1} max={50} style={{ width: '100%' }} />
                </Form.Item>

                <Form.Item
                  name="preloadSkillIds"
                  label={cv.preloadSkills || 'Preload Skills'}
                  tooltip={
                    cv.preloadSkillsHelp ||
                      'Skills listed here are injected at conversation start (isMeta user messages) so the agent sees their content from turn one. Costs tokens every turn — keep the set small.'
                  }
                >
                  <Select
                    mode="multiple"
                    allowClear
                    placeholder={cv.preloadSkillsPlaceholder || 'Pick skills to preload (optional)'}
                    optionFilterProp="label"
                    options={availablePreloadSkills.map((s) => ({
                      label: `${s.displayName || s.name} (${s.scope})`,
                      value: s.id,
                    }))}
                  />
                </Form.Item>

                {/* G9 live preview: one card per picked skill with a View-content button */}
                <Form.Item noStyle shouldUpdate={(prev, curr) =>
                  prev.preloadSkillIds !== curr.preloadSkillIds
                }>
                  {() => {
                    const picked: string[] = aiSettingsForm.getFieldValue('preloadSkillIds') || [];
                    if (picked.length === 0) return null;
                    const rows = picked
                      .map((id) => availablePreloadSkills.find((s) => s.id === id))
                      .filter((s): s is NonNullable<typeof s> => !!s);
                    return (
                      <div style={{ marginTop: -12, marginBottom: 20 }}>
                        <Space direction="vertical" style={{ width: '100%' }} size={8}>
                          {rows.map((s) => (
                            <Card
                              key={s.id}
                              size="small"
                              style={{ background: isDark ? '#1f1f1f' : '#fafafa' }}
                              bodyStyle={{ padding: '8px 12px' }}
                            >
                              <Row align="middle" gutter={12} wrap={false}>
                                <Col flex="auto" style={{ minWidth: 0 }}>
                                  <Space size={6} wrap>
                                    <Typography.Text strong>{s.displayName || s.name}</Typography.Text>
                                    <Tag>{s.scope}</Tag>
                                  </Space>
                                  {s.description && (
                                    <div style={{ marginTop: 2 }}>
                                      <Typography.Text type="secondary" style={{ fontSize: 12 }} ellipsis={{ tooltip: s.description }}>
                                        {s.description}
                                      </Typography.Text>
                                    </div>
                                  )}
                                </Col>
                                <Col>
                                  <Button
                                    size="small"
                                    icon={<FileTextOutlined />}
                                    onClick={() => openSkillPreview(s.id)}
                                  >
                                    {cv.previewSkill || 'Preview'}
                                  </Button>
                                </Col>
                              </Row>
                            </Card>
                          ))}
                        </Space>
                      </div>
                    );
                  }}
                </Form.Item>

                <Divider />

                <Title level={5}>{cv.identityCollection || 'Identity Collection'}</Title>
                <Form.Item label={cv.identityCollectionEnabled || 'Enable Identity Collection'}>
                  <Switch
                    checked={identityEnabled}
                    onChange={(checked) => {
                      setIdentityEnabled(checked);
                      // Pre-populate default fields when enabling for the first time
                      if (checked && identityFields.length === 0) {
                        setIdentityFields([
                          { key: 'name', label: '姓名 / Name', required: true },
                          { key: 'companyName', label: '公司名稱 / Company', required: true },
                          { key: 'email', label: '電子郵件 / Email', required: true },
                          { key: 'phone', label: '電話 / Phone', required: false },
                        ]);
                      }
                    }}
                  />
                </Form.Item>

                {identityEnabled && (
                  <>
                    <Form.Item name="identityCollectionTrigger" label={cv.identityCollectionTrigger || 'Collection Trigger'}>
                      <Select>
                        <Select.Option value="before_chat">{cv.triggerBeforeChat || 'Before Chat'}</Select.Option>
                        <Select.Option value="after_3_messages">{cv.triggerAfter3Messages || 'After 3 Messages'}</Select.Option>
                        <Select.Option value="natural">{cv.triggerNatural || 'Natural Opportunity'}</Select.Option>
                      </Select>
                    </Form.Item>

                    <Form.Item label={cv.identityFields || 'Identity Fields'}>
                      <Space direction="vertical" style={{ width: '100%' }} size={8}>
                        {identityFields.map((field, index) => (
                          <Space key={index} align="start" style={{ width: '100%' }}>
                            <Input
                              placeholder={cv.fieldKey || 'Field Key'}
                              value={field.key}
                              onChange={(e) => updateIdentityField(index, { key: e.target.value })}
                              style={{ width: 150 }}
                            />
                            <Input
                              placeholder={cv.fieldLabel || 'Field Label'}
                              value={field.label}
                              onChange={(e) => updateIdentityField(index, { label: e.target.value })}
                              style={{ width: 200 }}
                            />
                            <Checkbox
                              checked={field.required}
                              onChange={(e) => updateIdentityField(index, { required: e.target.checked })}
                            >
                              {cv.fieldRequired || 'Required'}
                            </Checkbox>
                            <Button
                              type="text"
                              danger
                              icon={<MinusCircleOutlined />}
                              onClick={() => removeIdentityField(index)}
                            />
                          </Space>
                        ))}
                        <Button type="dashed" onClick={addIdentityField} icon={<PlusOutlined />}>
                          {cv.addField || 'Add Field'}
                        </Button>
                      </Space>
                    </Form.Item>
                  </>
                )}

                {/* R9-1 (Sigtron sidecar integration plan §5.3): tenant.llmConfigId 變更僅影響後續通話；
                    in-flight 通話維持原 LlmConfig 直到結束，不需 sidecar 重啟。 */}
                <Alert
                  type="info"
                  showIcon
                  style={{ marginBottom: 16 }}
                  message={
                    t.channelVex?.voice?.changeAffectsNextCallBanner?.title ?? 'Changes only affect future calls.'
                  }
                  description={
                    t.channelVex?.voice?.changeAffectsNextCallBanner?.description ??
                      'In-progress calls will continue using the previous settings until they end.'
                  }
                />

                <Form.Item>
                  <Button type="primary" htmlType="submit" icon={<SaveOutlined />} loading={aiSettingsSaving}>
                    {t.common.save}
                  </Button>
                </Form.Item>
              </Form>
            </Card>
          ),
        },
        {
          key: 'voice',
          label: <span><AudioOutlined /> {t.channelVex?.voice?.section?.title || 'Voice'}</span>,
          children: id ? <VoiceConfigPage tenantId={id} /> : null,
        },
        {
          key: 'handoff',
          label: <span><SafetyOutlined /> {cv.handoffSettings || 'Handoff'}</span>,
          children: (
            <Card>
              <Form
                form={handoffForm}
                layout="vertical"
                onFinish={saveHandoff}
                style={{ maxWidth: 600 }}
              >
                <Title level={5}>{cv.handoffCommunication || 'Communication Channels'}</Title>
                <Form.Item name="slackBotToken" label={cv.slackBotToken || 'Slack Bot Token'}>
                  <Input.Password placeholder="xoxb-..." />
                </Form.Item>
                <Form.Item name="slackChannelId" label={cv.slackChannelId || 'Slack Channel ID'}>
                  <Input placeholder="C0XXXXXXXXX" />
                </Form.Item>
                <Form.Item name="teamsWebhookUrl" label={cv.teamsWebhookUrl || 'Teams Webhook URL'}>
                  <Input placeholder={cv.teamsWebhookUrlPlaceholder || 'Enter Microsoft Teams incoming webhook URL'} />
                </Form.Item>
                <Form.Item name="handoffMessage" label={cv.handoffMessageLabel || 'Handoff Message'}>
                  <TextArea rows={3} placeholder={cv.handoffMessagePlaceholder || 'Custom message sent to user when transferring to human agent...'} />
                </Form.Item>

                <Divider />

                <Title level={5}>{cv.handoffTriggerRules || 'Trigger Rules'}</Title>
                <Form.Item name="keywords" label={cv.handoffKeywords || 'Handoff Keywords'}>
                  <Select mode="tags" placeholder={cv.handoffKeywordsPlaceholder || 'Type keywords and press Enter'} />
                </Form.Item>
                <Form.Item name="profanityWords" label={cv.profanityWords || 'Profanity Words'}>
                  <Select mode="tags" placeholder={cv.profanityWordsPlaceholder || 'Type words and press Enter'} />
                </Form.Item>
                <Form.Item
                  name="confidenceThreshold"
                  label={cv.confidenceThreshold || 'Low Confidence Threshold'}
                >
                  <Slider min={0} max={1} step={0.05} marks={{ 0: '0', 0.5: '0.5', 1: '1' }} />
                </Form.Item>
                <Form.Item>
                  <Button type="primary" htmlType="submit" icon={<SaveOutlined />} loading={handoffSaving}>
                    {t.common.save}
                  </Button>
                </Form.Item>
              </Form>
            </Card>
          ),
        },
        {
          key: 'knowledgeBase',
          label: <span><BookOutlined /> {cv.knowledgeBase || 'Knowledge Base'}</span>,
          children: (
            <div>
              <Alert
                type="info"
                showIcon
                style={{ marginBottom: 16 }}
                message={
                  cv.knowledgeBaseSharedNote ||
                  "Documents uploaded here are stored in your tenant's shared knowledge base and also visible at /dashboard/documents. Both ChannelVex webchat and the InsightVex agent chat retrieve from the same store."
                }
              />
              <div style={{ marginBottom: 16 }}>
                <Upload
                  accept=".pdf,.txt,.docx"
                  showUploadList={false}
                  beforeUpload={(file) => {
                    handleDocumentUpload(file);
                    return false;
                  }}
                >
                  <Button icon={<UploadOutlined />} loading={uploading}>
                    {cv.uploadDocument || 'Upload Document'}
                  </Button>
                </Upload>
              </div>
              <Table
                columns={documentColumns}
                dataSource={documents}
                rowKey="id"
                loading={docsLoading}
                pagination={{ pageSize: 10 }}
                locale={{ emptyText: cv.noDocuments || 'No documents uploaded' }}
              />
            </div>
          ),
        },
        {
          key: 'storageSources',
          label: <span><CloudServerOutlined /> {cv.storageSources || 'Storage Sources'}</span>,
          children: (
            <div>
              <Card title={tp.storageOAuthCredentials || 'Storage OAuth Credentials'} style={{ marginBottom: 16 }}>
                <Form layout="vertical" style={{ maxWidth: 600 }}>
                  <Title level={5}>{tp.googleDrive || 'Google Drive'}</Title>
                  <Form.Item label={tp.oauthClientId || 'Client ID'}>
                    <Input
                      value={tenant?.googleOAuthClientId || ''}
                      onChange={e => setTenant(prev => prev ? { ...prev, googleOAuthClientId: e.target.value } : prev)}
                      placeholder={tp.googleOAuthClientIdPlaceholder || 'Google OAuth Client ID'}
                    />
                  </Form.Item>
                  <Form.Item label={tp.oauthClientSecret || 'Client Secret'}>
                    <Input.Password
                      value={tenant?.googleOAuthClientSecret || ''}
                      onChange={e => setTenant(prev => prev ? { ...prev, googleOAuthClientSecret: e.target.value } : prev)}
                      placeholder={tp.googleOAuthClientSecretPlaceholder || 'Google OAuth Client Secret'}
                    />
                  </Form.Item>
                  <Divider />
                  <Title level={5}>{tp.oneDrive || 'OneDrive'}</Title>
                  <Form.Item label={tp.oauthClientId || 'Client ID'}>
                    <Input
                      value={tenant?.azureOAuthClientId || ''}
                      onChange={e => setTenant(prev => prev ? { ...prev, azureOAuthClientId: e.target.value } : prev)}
                      placeholder={tp.azureOAuthClientIdPlaceholder || 'Azure OAuth Client ID'}
                    />
                  </Form.Item>
                  <Form.Item label={tp.oauthClientSecret || 'Client Secret'}>
                    <Input.Password
                      value={tenant?.azureOAuthClientSecret || ''}
                      onChange={e => setTenant(prev => prev ? { ...prev, azureOAuthClientSecret: e.target.value } : prev)}
                      placeholder={tp.azureOAuthClientSecretPlaceholder || 'Azure OAuth Client Secret'}
                    />
                  </Form.Item>
                  <Button
                    type="primary"
                    icon={<SaveOutlined />}
                    loading={saving}
                    onClick={async () => {
                      if (!tenant) return;
                      setSaving(true);
                      try {
                        await channelVexApi.updateTenant(tenant.id, {
                          googleOAuthClientId: tenant.googleOAuthClientId,
                          googleOAuthClientSecret: tenant.googleOAuthClientSecret,
                          azureOAuthClientId: tenant.azureOAuthClientId,
                          azureOAuthClientSecret: tenant.azureOAuthClientSecret,
                        });
                        message.success(t.common.savedSuccessfully);
                      } catch {
                        message.error(t.common.error);
                      } finally {
                        setSaving(false);
                      }
                    }}
                  >
                    {t.common.save}
                  </Button>
                </Form>
              </Card>
              <Card>
                <Empty
                  image={Empty.PRESENTED_IMAGE_SIMPLE}
                  description={
                    <Space direction="vertical" size={8} style={{ textAlign: 'center' }}>
                      <Text>{cv.storageSourcesManagedByTenant || 'Storage sources are configured by the tenant through the Tenant Portal.'}</Text>
                      <Text type="secondary">
                        {cv.storageSourcesCount
                          ? cv.storageSourcesCount.replace('{{count}}', String(tenant?.storageSources?.length ?? 0))
                          : `This tenant has ${tenant?.storageSources?.length ?? 0} connected source(s).`}
                      </Text>
                    </Space>
                  }
                />
              </Card>
            </div>
          ),
        },
        {
          key: 'templates',
          label: <span><FileTextOutlined /> {cv.templates || 'Templates'}</span>,
          children: (
            <div>
              <div style={{ marginBottom: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <Space>
                  <Select
                    value={templateLocale}
                    onChange={setTemplateLocale}
                    style={{ width: 200 }}
                    showSearch
                    optionFilterProp="children"
                  >
                    {locales.map((loc) => (
                      <Select.Option key={loc} value={loc}>{localeNames[loc]}</Select.Option>
                    ))}
                  </Select>
                  <Button
                    icon={<FileTextOutlined />}
                    onClick={() => {
                      const defaults = DEFAULT_TEMPLATES[templateLocale] || DEFAULT_TEMPLATES['en'];
                      const companyName = tenant?.name || 'Our Company';
                      setTemplates((prev) => {
                        const updated = [...prev];
                        for (const [type, content] of Object.entries(defaults)) {
                          const existing = updated.findIndex((t) => t.templateType === type && t.locale === templateLocale);
                          const resolved = content.replace(/\{\{company_name\}\}/g, companyName);
                          if (existing >= 0) {
                            if (!updated[existing].content) {
                              updated[existing] = { ...updated[existing], content: resolved };
                            }
                          } else {
                            updated.push({
                              id: `new-${type}-${templateLocale}`,
                              templateType: type,
                              locale: templateLocale,
                              content: resolved,
                              isActive: true,
                            } as TemplateData);
                          }
                        }
                        return updated;
                      });
                      message.info(cv.defaultsLoaded || 'Default templates loaded. Review and save.');
                    }}
                  >
                    {cv.loadDefaults || 'Load Defaults'}
                  </Button>
                </Space>
                <Button
                  type="primary"
                  icon={<SaveOutlined />}
                  onClick={saveTemplates}
                  loading={templateSaving}
                >
                  {cv.saveAll || 'Save All'}
                </Button>
              </div>

              <Space direction="vertical" style={{ width: '100%' }} size={12}>
                {TEMPLATE_TYPES.map((type) => (
                  <Card key={type} size="small" title={(cv as any)[`template_${type}`] || type.replace(/_/g, ' ').replace(/\b\w/g, (c: string) => c.toUpperCase())}>
                    <TextArea
                      rows={3}
                      value={getTemplateContent(type)}
                      onChange={(e) => setTemplateContent(type, e.target.value)}
                      placeholder={cv.templatePlaceholder || 'Enter template content...'}
                    />
                  </Card>
                ))}
              </Space>
            </div>
          ),
        },
        {
          key: 'members',
          label: <span><TeamOutlined /> {tp.members || 'Members'}</span>,
          children: (
            <div>
              {tp.membersHint && (
                <Alert
                  type="info"
                  showIcon
                  message={tp.membersHint}
                  style={{ marginBottom: 16 }}
                />
              )}
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 16 }}>
                <span />
                <Button type="primary" icon={<PlusOutlined />} onClick={() => setAddMemberModal(true)}>
                  {tp.addMember || 'Add Member'}
                </Button>
              </div>
              <Table
                columns={[
                  {
                    title: tp.name || 'Name',
                    key: 'name',
                    render: (_: any, record: any) => record.user?.name || '-',
                  },
                  {
                    title: tp.email || 'Email',
                    key: 'email',
                    render: (_: any, record: any) => record.user?.email || '-',
                  },
                  {
                    title: tp.memberRole || 'Role',
                    key: 'role',
                    render: (_: any, record: any) => (
                      <Select
                        value={record.role}
                        onChange={(val) => handleUpdateMemberRole(record.id, val)}
                        size="small"
                        style={{ width: 130 }}
                      >
                        <Select.Option value="tenant_admin">
                          <Tag color="blue">{tp.tenantAdmin || 'Admin'}</Tag>
                        </Select.Option>
                        <Select.Option value="tenant_viewer">
                          <Tag>{tp.tenantViewer || 'Viewer'}</Tag>
                        </Select.Option>
                      </Select>
                    ),
                  },
                  {
                    title: t.common.createdAt || 'Added',
                    dataIndex: 'createdAt',
                    key: 'createdAt',
                    render: (dt: string) => new Date(dt).toLocaleDateString(),
                  },
                  {
                    title: t.common.actions || 'Actions',
                    key: 'actions',
                    align: 'center' as const,
                    render: (_: any, record: any) => (
                      <Popconfirm
                        title={t.messages.confirmDelete || 'Are you sure?'}
                        onConfirm={() => handleRemoveMember(record.id)}
                      >
                        <Button type="text" danger icon={<DeleteOutlined />} size="small" />
                      </Popconfirm>
                    ),
                  },
                ]}
                dataSource={members}
                rowKey="id"
                loading={membersLoading}
                pagination={{ pageSize: 20 }}
              />
              <Modal
                open={addMemberModal}
                title={tp.addMember || 'Add Member'}
                onCancel={() => { setAddMemberModal(false); addMemberForm.resetFields(); }}
                onOk={() => addMemberForm.submit()}
                okText={t.common.add || 'Add'}
              >
                <Form form={addMemberForm} layout="vertical" onFinish={handleAddMember}>
                  <Form.Item name="email" label={tp.memberEmail || 'User Email'} rules={[{ required: true, type: 'email' }]}>
                    <Input placeholder="user@example.com" />
                  </Form.Item>
                  <Form.Item name="name" label={t.common.name || 'Name'}>
                    <Input placeholder="Display name (optional, auto-generated from email if empty)" />
                  </Form.Item>
                  <Form.Item name="password" label="Password" extra="Required if user doesn't have an InsightVex account yet. Leave empty for existing users.">
                    <Input.Password placeholder="Set password for new user (min 6 chars)" />
                  </Form.Item>
                  <Form.Item name="role" label={tp.memberRole || 'Role'} initialValue="tenant_admin">
                    <Select>
                      <Select.Option value="tenant_admin">{tp.tenantAdmin || 'Admin'}</Select.Option>
                      <Select.Option value="tenant_viewer">{tp.tenantViewer || 'Viewer'}</Select.Option>
                    </Select>
                  </Form.Item>
                </Form>
              </Modal>
            </div>
          ),
        },
        // HR Recruitment tab
        {
          key: 'hr',
          label: <span><TeamOutlined /> {cv.hr?.tab || 'HR Recruitment'}</span>,
          children: (
            <div>
              {/* Config Card */}
              <Card
                title={cv.hr?.config || 'HR Configuration'}
                style={{ marginBottom: 16 }}
                size="small"
              >
                <Row gutter={24}>
                  {/* Left: HR Users */}
                  <Col span={12}>
                    <Typography.Text strong style={{ display: 'block', marginBottom: 8 }}>
                      {cv.hr?.hrUsers || 'HR Users'}
                    </Typography.Text>
                    <Table
                      dataSource={hrUsers}
                      size="small"
                      pagination={false}
                      rowKey={(record: any, idx) => `${record.channelType}-${record.channelUserId || idx}`}
                      columns={[
                        {
                          title: cv.channelType || 'Channel',
                          dataIndex: 'channelType',
                          width: 140,
                          render: (_: any, record: any, idx: number) => (
                            <Select
                              value={record.channelType}
                              size="small"
                              style={{ width: 120 }}
                              onChange={(val) => {
                                const updated = [...hrUsers];
                                updated[idx] = { ...updated[idx], channelType: val };
                                setHrUsers(updated);
                              }}
                            >
                              <Select.Option value="line">LINE</Select.Option>
                              <Select.Option value="whatsapp_cloud">WhatsApp</Select.Option>
                              <Select.Option value="telegram">Telegram</Select.Option>
                              <Select.Option value="webchat">WebChat</Select.Option>
                            </Select>
                          ),
                        },
                        {
                          title: 'User ID',
                          dataIndex: 'channelUserId',
                          render: (_: any, record: any, idx: number) => (
                            <Input
                              value={record.channelUserId}
                              size="small"
                              onChange={(e) => {
                                const updated = [...hrUsers];
                                updated[idx] = { ...updated[idx], channelUserId: e.target.value };
                                setHrUsers(updated);
                              }}
                            />
                          ),
                        },
                        {
                          title: '',
                          width: 40,
                          render: (_: any, __: any, idx: number) => (
                            <Button
                              type="text"
                              danger
                              size="small"
                              icon={<DeleteOutlined />}
                              onClick={() => {
                                const updated = hrUsers.filter((_, i) => i !== idx);
                                setHrUsers(updated);
                              }}
                            />
                          ),
                        },
                      ]}
                    />
                    <Space style={{ marginTop: 8 }}>
                      <Button
                        size="small"
                        icon={<PlusOutlined />}
                        onClick={() => setHrUsers([...hrUsers, { channelType: 'line', channelUserId: '' }])}
                      >
                        {cv.hr?.addHrUser || 'Add HR User'}
                      </Button>
                      <Button
                        type="primary"
                        size="small"
                        icon={<SaveOutlined />}
                        loading={hrUsersSaving}
                        onClick={saveHrUsers}
                      >
                        {t.common.save}
                      </Button>
                    </Space>
                  </Col>

                  {/* Right: Pipeline Stats */}
                  <Col span={12}>
                    <Typography.Text strong style={{ display: 'block', marginBottom: 8 }}>
                      {cv.hr?.pipelineSummary || 'Pipeline Summary'}
                    </Typography.Text>
                    <Row gutter={[8, 8]}>
                      {[
                        { label: cv.hr?.total || 'Total', count: hrCandidatesTotal, color: undefined },
                        { label: cv.hr?.new || 'New', count: hrCandidates.filter((c: any) => c.state === 'NEW').length, color: '#faad14' },
                        { label: cv.hr?.analyzed || 'Analyzed', count: hrCandidates.filter((c: any) => c.state === 'RESUME_ANALYZED').length, color: '#52c41a' },
                        { label: cv.hr?.interviewing || 'Interviewing', count: hrCandidates.filter((c: any) => ['INTERVIEW_SENT', 'INTERVIEW_DONE'].includes(c.state)).length, color: '#1890ff' },
                        { label: cv.hr?.decided || 'Decided', count: hrCandidates.filter((c: any) => c.state === 'HR_DECIDED').length, color: '#722ed1' },
                        { label: cv.hr?.talentPool || 'Talent Pool', count: hrCandidates.filter((c: any) => c.state === 'TALENT_POOL').length, color: '#13c2c2' },
                      ].map((stat) => (
                        <Col span={8} key={stat.label}>
                          <Card size="small" style={{ textAlign: 'center' }}>
                            <div style={{ fontSize: 20, fontWeight: 'bold', color: stat.color }}>{stat.count}</div>
                            <div style={{ fontSize: 12, color: '#999' }}>{stat.label}</div>
                          </Card>
                        </Col>
                      ))}
                    </Row>
                  </Col>
                </Row>
              </Card>

              {/* Candidate Table */}
              <Card title={cv.hr?.candidates || 'Candidates'} size="small">
                <Space style={{ marginBottom: 12 }}>
                  <Select
                    placeholder={cv.hr?.allStates || 'All States'}
                    allowClear
                    style={{ width: 160 }}
                    value={hrFilters.state}
                    onChange={(val) => setHrFilters({ ...hrFilters, state: val, page: 1 })}
                  >
                    {['NEW', 'RESUME_SUBMITTED', 'RESUME_ANALYZED', 'INTERVIEW_SENT', 'INTERVIEW_DONE', 'HR_DECIDED', 'TALENT_POOL', 'CLOSED'].map((s) => (
                      <Select.Option key={s} value={s}>{HR_STATE_LABELS[s] || s}</Select.Option>
                    ))}
                  </Select>
                  <Input.Search
                    placeholder={cv.hr?.allRoles || 'Search role...'}
                    style={{ width: 200 }}
                    allowClear
                    onSearch={(val) => setHrFilters({ ...hrFilters, jobTag: val || undefined, page: 1 })}
                    onChange={(e) => { if (!e.target.value) setHrFilters({ ...hrFilters, jobTag: undefined, page: 1 }); }}
                  />
                </Space>
                <Table
                  dataSource={hrCandidates}
                  loading={hrCandidatesLoading}
                  rowKey="id"
                  size="small"
                  onRow={(record) => ({
                    onClick: () => fetchHrCandidate(record.id),
                    style: { cursor: 'pointer' },
                  })}
                  pagination={{
                    current: hrFilters.page,
                    pageSize: 20,
                    total: hrCandidatesTotal,
                    onChange: (page) => setHrFilters({ ...hrFilters, page }),
                    showSizeChanger: false,
                  }}
                  columns={[
                    {
                      title: t.common.name || 'Name',
                      dataIndex: 'name',
                      render: (name: string) => <Typography.Text strong>{name || cv.hr?.unknown || 'Unknown'}</Typography.Text>,
                    },
                    {
                      title: cv.hr?.role || 'Role',
                      dataIndex: 'jobTag',
                      render: (tag: string) => tag ? <Tag>{tag}</Tag> : '—',
                    },
                    {
                      title: t.common.status || 'State',
                      dataIndex: 'state',
                      render: (state: string) => {
                        const colorMap: Record<string, string> = {
                          NEW: 'default', RESUME_SUBMITTED: 'orange', RESUME_ANALYZED: 'green',
                          INTERVIEW_SENT: 'blue', INTERVIEW_DONE: 'cyan', HR_DECIDED: 'purple',
                          TALENT_POOL: 'geekblue', CLOSED: 'default',
                        };
                        return <Tag color={colorMap[state] || 'default'}>{HR_STATE_LABELS[state] || state}</Tag>;
                      },
                    },
                    {
                      title: cv.hr?.score || 'Score',
                      dataIndex: 'overallScore',
                      width: 80,
                      render: (score: number | null) => score !== null && score !== undefined ? <span style={{ color: score >= 70 ? '#52c41a' : score >= 40 ? '#faad14' : '#f5222d' }}>⭐ {score}</span> : '—',
                    },
                    {
                      title: cv.hr?.skills || 'Skills',
                      dataIndex: 'skills',
                      ellipsis: true,
                      render: (skills: string[]) => skills?.length ? skills.slice(0, 3).join(', ') + (skills.length > 3 ? '...' : '') : '—',
                    },
                    {
                      title: t.common.updatedAt || 'Updated',
                      dataIndex: 'updatedAt',
                      width: 140,
                      render: (d: string) => d ? new Date(d).toLocaleDateString() : '—',
                    },
                  ]}
                />
              </Card>
            </div>
          ),
        },
        {
          key: 'conversations',
          label: <span><MessageOutlined /> {cv.conversations || 'Conversations'}</span>,
          children: (
            <div>
              <Space style={{ marginBottom: 16 }}>
                <Select
                  placeholder={cv.filterMode || 'Filter by mode'}
                  allowClear
                  style={{ width: 150 }}
                  value={convoFilters.mode}
                  onChange={(v) => setConvoFilters((f) => ({ ...f, mode: v }))}
                >
                  <Select.Option value="ai">AI</Select.Option>
                  <Select.Option value="human">Human</Select.Option>
                  <Select.Option value="idle">Idle</Select.Option>
                </Select>
                <Select
                  placeholder={cv.filterChannel || 'Filter by channel'}
                  allowClear
                  style={{ width: 150 }}
                  value={convoFilters.channelType}
                  onChange={(v) => setConvoFilters((f) => ({ ...f, channelType: v }))}
                >
                  {CHANNEL_TYPES.map((ct) => (
                    <Select.Option key={ct.value} value={ct.value}>{ct.label}</Select.Option>
                  ))}
                </Select>
              </Space>
              <Table
                columns={conversationColumns}
                dataSource={conversations}
                rowKey="id"
                loading={convoLoading}
                pagination={{ pageSize: 20 }}
                onRow={(record) => ({
                  onClick: () => navigate(`/dashboard/channelvex/${id}/conversations/${record.id}`),
                  style: { cursor: 'pointer' },
                })}
              />
            </div>
          ),
        },
        ];

        const visibleTabs = allTabs.filter(tab => {
          if (activeConfig.hiddenTabs.includes(tab.key)) return false;
          const isExclusive = USE_CASE_CONFIGS.some(c => c.extraTabs.includes(tab.key));
          if (isExclusive && !activeConfig.extraTabs.includes(tab.key)) return false;
          return true;
        });

        return <Tabs activeKey={activeTab} onChange={setActiveTab} items={visibleTabs} />;
      })()}

      {/* HR Candidate Detail Drawer */}
      <Drawer
        title={hrSelectedCandidate ? `${hrSelectedCandidate.name || cv.hr?.unknown || 'Unknown'} — ${hrSelectedCandidate.jobTag || cv.hr?.noRole || 'No Role'}` : cv.hr?.candidateDetail || 'Candidate Detail'}
        open={hrDrawerOpen}
        onClose={() => { setHrDrawerOpen(false); setHrSelectedCandidate(null); }}
        width={480}
      >
        <Spin spinning={hrDrawerLoading}>
        {hrSelectedCandidate && (
          <div>
            {/* Header: Name + Score */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <div>
                <Typography.Title level={4} style={{ margin: 0 }}>{hrSelectedCandidate.name || cv.hr?.unknown || 'Unknown'}</Typography.Title>
                <Typography.Text type="secondary">{hrSelectedCandidate.jobTag || cv.hr?.noRole || 'No role specified'}</Typography.Text>
              </div>
              {hrSelectedCandidate.overallScore !== null && hrSelectedCandidate.overallScore !== undefined && (
                <div style={{ textAlign: 'center' }}>
                  <div style={{
                    width: 56, height: 56, borderRadius: '50%',
                    background: hrSelectedCandidate.overallScore >= 70 ? '#52c41a22' : hrSelectedCandidate.overallScore >= 40 ? '#faad1422' : '#f5222d22',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    fontSize: 20, fontWeight: 'bold',
                    color: hrSelectedCandidate.overallScore >= 70 ? '#52c41a' : hrSelectedCandidate.overallScore >= 40 ? '#faad14' : '#f5222d',
                  }}>
                    {hrSelectedCandidate.overallScore}
                  </div>
                  <div style={{ fontSize: 11, color: '#999' }}>/ 100</div>
                </div>
              )}
            </div>

            {/* State Badge */}
            <div style={{ marginBottom: 16 }}>
              <Tag color={{
                NEW: 'default', RESUME_SUBMITTED: 'orange', RESUME_ANALYZED: 'green',
                INTERVIEW_SENT: 'blue', INTERVIEW_DONE: 'cyan', HR_DECIDED: 'purple',
                TALENT_POOL: 'geekblue', CLOSED: 'default',
              }[hrSelectedCandidate.state as string] || 'default'}>
                {HR_STATE_LABELS[hrSelectedCandidate.state] || hrSelectedCandidate.state}
              </Tag>
            </div>

            {/* Contact Info */}
            <Card size="small" title={cv.hr?.contact || 'Contact'} style={{ marginBottom: 16 }}>
              <div style={{ display: 'grid', gridTemplateColumns: '80px 1fr', gap: '4px 8px', fontSize: 13 }}>
                {hrSelectedCandidate.email && <><Typography.Text type="secondary">{cv.hr?.email || 'Email'}</Typography.Text><span>{hrSelectedCandidate.email}</span></>}
                {hrSelectedCandidate.phone && <><Typography.Text type="secondary">{cv.hr?.phone || 'Phone'}</Typography.Text><span>{hrSelectedCandidate.phone}</span></>}
                {hrSelectedCandidate.experienceYears != null && <><Typography.Text type="secondary">{cv.hr?.experience || 'Exp.'}</Typography.Text><span>{hrSelectedCandidate.experienceYears} years</span></>}
                {hrSelectedCandidate.currentCompany && <><Typography.Text type="secondary">{cv.hr?.company || 'Company'}</Typography.Text><span>{hrSelectedCandidate.currentCompany}</span></>}
                {hrSelectedCandidate.currentTitle && <><Typography.Text type="secondary">{cv.hr?.jobTitle || 'Title'}</Typography.Text><span>{hrSelectedCandidate.currentTitle}</span></>}
                {hrSelectedCandidate.education && <><Typography.Text type="secondary">{cv.hr?.education || 'Education'}</Typography.Text><span>{hrSelectedCandidate.education}</span></>}
              </div>
            </Card>

            {/* Skills */}
            {hrSelectedCandidate.skills?.length > 0 && (
              <div style={{ marginBottom: 16 }}>
                <Typography.Text type="secondary" style={{ display: 'block', marginBottom: 4, fontSize: 12 }}>{cv.hr?.skills || 'Skills'}</Typography.Text>
                <Space wrap>
                  {hrSelectedCandidate.skills.map((s: string) => <Tag key={s} color="blue">{s}</Tag>)}
                </Space>
              </div>
            )}

            {/* Resume Summary */}
            <Card size="small" title={<span><FileTextOutlined /> {cv.hr?.resumeSummary || 'Resume Summary'}</span>} style={{ marginBottom: 16 }}>
              <Typography.Paragraph style={{ margin: 0, whiteSpace: 'pre-wrap' }}>
                {hrSelectedCandidate.resumeSummary || cv.hr?.noResumeSummary || 'No resume summary available.'}
              </Typography.Paragraph>
            </Card>

            {/* Interview Summary */}
            <Card
              size="small"
              title={<span><CustomerServiceOutlined /> {cv.hr?.interviewSummary || 'Interview Summary'}</span>}
              style={{ marginBottom: 16, opacity: hrSelectedCandidate.interviewSummary ? 1 : 0.5 }}
            >
              <Typography.Paragraph style={{ margin: 0, whiteSpace: 'pre-wrap', fontStyle: hrSelectedCandidate.interviewSummary ? 'normal' : 'italic' }}>
                {hrSelectedCandidate.interviewSummary || cv.hr?.noInterview || 'No interview data yet.'}
              </Typography.Paragraph>
            </Card>

            {/* HR Decision (if exists) */}
            {hrSelectedCandidate.hrDecision && (
              <Card size="small" title={cv.hr?.decision || 'Decision'} style={{ marginBottom: 16 }}>
                <Tag color={
                  hrSelectedCandidate.hrDecision === 'hire' ? 'green' :
                  hrSelectedCandidate.hrDecision === 'next_round' ? 'blue' :
                  hrSelectedCandidate.hrDecision === 'talent_pool' ? 'geekblue' : 'red'
                }>
                  {hrSelectedCandidate.hrDecision === 'hire' ? (cv.hr?.hire || 'Hire') :
                   hrSelectedCandidate.hrDecision === 'next_round' ? (cv.hr?.nextRound || 'Next Round') :
                   hrSelectedCandidate.hrDecision === 'talent_pool' ? (cv.hr?.talentPool || 'Talent Pool') :
                   (cv.hr?.reject || 'Reject')}
                </Tag>
                {hrSelectedCandidate.hrDecisionNote && (
                  <Typography.Paragraph type="secondary" style={{ marginTop: 8, marginBottom: 0 }}>
                    {hrSelectedCandidate.hrDecisionNote}
                  </Typography.Paragraph>
                )}
              </Card>
            )}

            {/* Action Buttons (informational for MVP) */}
            {!['CLOSED', 'HR_DECIDED'].includes(hrSelectedCandidate.state) && (
              <Card size="small" style={{ marginTop: 12 }}>
                <Typography.Text type="secondary" style={{ display: 'block', marginBottom: 8, fontSize: 11 }}>
                  {cv.hr?.botAction || 'Use the bot to perform these actions'}
                </Typography.Text>
                <Space direction="vertical" style={{ width: '100%' }}>
                  {hrSelectedCandidate.state === 'RESUME_ANALYZED' && (
                    <Tooltip title={cv.hr?.botAction || 'Use the bot to perform this action'}>
                      <Button block icon={<CustomerServiceOutlined />} disabled>{cv.hr?.sendInterview || 'Send AI Interview'}</Button>
                    </Tooltip>
                  )}
                  {['INTERVIEW_DONE', 'RESUME_ANALYZED'].includes(hrSelectedCandidate.state) && (
                    <Space style={{ width: '100%' }}>
                      <Tooltip title={cv.hr?.botAction}><Button style={{ flex: 1 }} disabled>{cv.hr?.nextRound || 'Next Round'}</Button></Tooltip>
                      <Tooltip title={cv.hr?.botAction}><Button style={{ flex: 1 }} disabled>{cv.hr?.talentPool || 'Talent Pool'}</Button></Tooltip>
                      <Tooltip title={cv.hr?.botAction}><Button style={{ flex: 1 }} danger disabled>{cv.hr?.reject || 'Reject'}</Button></Tooltip>
                    </Space>
                  )}
                </Space>
              </Card>
            )}
          </div>
        )}
        </Spin>
      </Drawer>

      {/* G9 live preview: full skill content modal */}
      <Modal
        open={!!previewSkill || previewLoading}
        onCancel={() => setPreviewSkill(null)}
        footer={[
          <Button key="close" onClick={() => setPreviewSkill(null)}>
            {t.common?.close || 'Close'}
          </Button>,
        ]}
        width={780}
        title={
          previewSkill ? (
            <Space size={8}>
              <Typography.Text strong>
                {previewSkill.displayName || previewSkill.name}
              </Typography.Text>
              <Tag>{previewSkill.scope}</Tag>
            </Space>
          ) : (
            cv.previewSkill || 'Preview'
          )
        }
        destroyOnClose
      >
        {previewLoading ? (
          <div style={{ textAlign: 'center', padding: 48 }}>
            <Spin />
          </div>
        ) : previewSkill ? (
          <>
            {previewSkill.description && (
              <Typography.Paragraph type="secondary" style={{ marginBottom: 12 }}>
                {previewSkill.description}
              </Typography.Paragraph>
            )}
            <div
              style={{
                maxHeight: 520,
                overflow: 'auto',
                background: isDark ? '#141414' : '#f5f5f5',
                border: `1px solid ${isDark ? '#303030' : '#e5e5e5'}`,
                borderRadius: 6,
                padding: 12,
              }}
            >
              <pre
                style={{
                  margin: 0,
                  fontSize: 12,
                  lineHeight: 1.5,
                  whiteSpace: 'pre-wrap',
                  wordBreak: 'break-word',
                  fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
                }}
              >
                {previewSkill.content || '(empty)'}
              </pre>
            </div>
          </>
        ) : null}
      </Modal>
    </Space>
  );
}
