/**
 * Tenant Portal - Settings
 *
 * Tabs: General, Channels, AI Settings, Handoff Rules
 */

import { useState, useEffect } from 'react';
import {
  Tabs,
  Card,
  Form,
  Input,
  Select,
  Button,
  Typography,
  App,
  Spin,
  Switch,
  Space,
  Tag,
  Popconfirm,
  InputNumber,
  Slider,
  Modal,
  Empty,
  Divider,
  Row,
  Col,
} from 'antd';
import {
  SaveOutlined,
  PlusOutlined,
  DeleteOutlined,
  EditOutlined,
  CopyOutlined,
  CheckCircleOutlined,
  CloseCircleOutlined,
  CloudServerOutlined,
  GlobalOutlined,
} from '@ant-design/icons';
import { useApp } from '@/contexts/AppContext';
import { tenantPortalApi } from '@/lib/api';
import { locales, localeNames } from '@/lib/i18n/locales';

const { Title, Text } = Typography;
const { TextArea } = Input;

const CHANNEL_TYPES = [
  { value: 'line', label: 'LINE' },
  { value: 'whatsapp_cloud', label: 'WhatsApp' },
  { value: 'telegram', label: 'Telegram' },
  { value: 'webchat', label: 'Web Chat' },
];

// ---------------------------------------------------------------------------
// System Prompt Presets (locale-aware) — same as admin detail page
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
    },
  },
};

/** Mask a secret token: show only last 4 chars */
function maskToken(value: string | undefined | null): string {
  if (!value) return '';
  if (value.length <= 4) return '****';
  return '****' + value.slice(-4);
}

export default function TenantSettingsPage() {
  const { t, isDark, activeTenantId } = useApp();
  const { message } = App.useApp();
  const tenantId = activeTenantId || '';
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('general');

  // General settings
  const [generalForm] = Form.useForm();
  const [savingGeneral, setSavingGeneral] = useState(false);
  const [tenantName, setTenantName] = useState('');
  const [defaultLocale, setDefaultLocale] = useState('en');

  // Channels
  const [channels, setChannels] = useState<any[]>([]);
  const [channelsLoading, setChannelsLoading] = useState(false);
  const [channelModalVisible, setChannelModalVisible] = useState(false);
  const [channelModalMode, setChannelModalMode] = useState<'add' | 'edit'>('add');
  const [channelModalForm] = Form.useForm();
  const [channelModalSaving, setChannelModalSaving] = useState(false);
  const [editingChannel, setEditingChannel] = useState<any>(null);
  const [selectedChannelType, setSelectedChannelType] = useState<string>('line');

  // AI Settings
  const [aiForm] = Form.useForm();
  const [savingAi, setSavingAi] = useState(false);

  // Handoff
  const [handoffForm] = Form.useForm();
  const [savingHandoff, setSavingHandoff] = useState(false);

  // Storage OAuth
  const [storageForm] = Form.useForm();
  const [savingStorage, setSavingStorage] = useState(false);

  const cv = t.channelVex || {} as any;
  const tp = t.tenantPortal;

  const webhookBaseUrl = window.location.origin.replace(/:\d+$/, ':3000');

  useEffect(() => {
    const fetchAll = async () => {
      try {
        const [settingsRes, channelsRes, aiRes, handoffRes] = await Promise.allSettled([
          tenantPortalApi.getSettings(),
          tenantPortalApi.getChannels(),
          tenantPortalApi.getAiSettings(),
          tenantPortalApi.getHandoffRules(),
        ]);

        if (settingsRes.status === 'fulfilled') {
          const data = settingsRes.value.data?.data || settingsRes.value.data;
          generalForm.setFieldsValue(data);
          setTenantName(data.name || '');
          setDefaultLocale(data.defaultLocale || 'en');
          storageForm.setFieldsValue({
            googleOAuthClientId: data.googleOAuthClientId || '',
            googleOAuthClientSecret: data.googleOAuthClientSecret || '',
            azureOAuthClientId: data.azureOAuthClientId || '',
            azureOAuthClientSecret: data.azureOAuthClientSecret || '',
          });
        }
        if (channelsRes.status === 'fulfilled') {
          const data = channelsRes.value.data?.data || channelsRes.value.data;
          setChannels(Array.isArray(data) ? data : []);
        }
        if (aiRes.status === 'fulfilled') {
          const data = aiRes.value.data?.data || aiRes.value.data;
          aiForm.setFieldsValue(data);
        }
        if (handoffRes.status === 'fulfilled') {
          const data = handoffRes.value.data?.data || handoffRes.value.data;
          // Backend returns handoffRules as a parsed JSON object — map into individual form fields
          const rules = data.handoffRules || {};
          handoffForm.setFieldsValue({
            handoffKeywords: rules.keywords?.join(', ') || '',
            profanityWords: rules.profanityWords?.join(', ') || '',
            confidenceThreshold: rules.confidenceThreshold ?? 0.5,
            slackBotToken: data.slackBotToken || '',
            slackChannelId: data.slackChannelId || '',
            teamsWebhookUrl: data.teamsWebhookUrl || '',
            handoffMessage: data.handoffMessage || '',
          });
        }
      } catch {
        // handled individually
      } finally {
        setLoading(false);
      }
    };
    fetchAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const fetchChannels = async () => {
    setChannelsLoading(true);
    try {
      const res = await tenantPortalApi.getChannels();
      const data = res.data?.data || res.data;
      // Parse config JSON strings to objects
      const parsed = (Array.isArray(data) ? data : []).map((ch: any) => ({
        ...ch,
        config: typeof ch.config === 'string' ? (() => { try { return JSON.parse(ch.config); } catch { return {}; } })() : (ch.config || {}),
      }));
      setChannels(parsed);
    } catch {
      // ignore
    } finally {
      setChannelsLoading(false);
    }
  };

  const handleSaveGeneral = async () => {
    setSavingGeneral(true);
    try {
      const values = await generalForm.validateFields();
      await tenantPortalApi.updateSettings(values);
      setTenantName(values.name || '');
      setDefaultLocale(values.defaultLocale || 'en');
      message.success(t.common.savedSuccessfully);
    } catch {
      message.error(t.common.error);
    } finally {
      setSavingGeneral(false);
    }
  };

  const handleSaveAi = async () => {
    setSavingAi(true);
    try {
      const values = await aiForm.validateFields();
      await tenantPortalApi.updateAiSettings(values);
      message.success(t.common.savedSuccessfully);
    } catch {
      message.error(t.common.error);
    } finally {
      setSavingAi(false);
    }
  };

  const handleSaveHandoff = async () => {
    setSavingHandoff(true);
    try {
      const values = await handoffForm.validateFields();
      // Reassemble individual form fields back into the handoffRules JSON blob
      const handoffRules = JSON.stringify({
        keywords: values.handoffKeywords?.split(',').map((s: string) => s.trim()).filter(Boolean) || [],
        profanityWords: values.profanityWords?.split(',').map((s: string) => s.trim()).filter(Boolean) || [],
        confidenceThreshold: values.confidenceThreshold ?? 0.5,
      });
      await tenantPortalApi.updateHandoffRules({
        handoffRules,
        slackBotToken: values.slackBotToken,
        slackChannelId: values.slackChannelId,
        teamsWebhookUrl: values.teamsWebhookUrl,
        handoffMessage: values.handoffMessage,
      });
      message.success(t.common.savedSuccessfully);
    } catch {
      message.error(t.common.error);
    } finally {
      setSavingHandoff(false);
    }
  };

  const handleSaveStorage = async () => {
    setSavingStorage(true);
    try {
      const values = await storageForm.validateFields();
      await tenantPortalApi.updateSettings(values);
      message.success(t.common.savedSuccessfully);
    } catch {
      message.error(t.common.error);
    } finally {
      setSavingStorage(false);
    }
  };

  const handleDeleteChannel = async (chId: string) => {
    try {
      await tenantPortalApi.deleteChannel(chId);
      message.success(t.common.deletedSuccessfully);
      setChannels(prev => prev.filter(c => c.id !== chId));
    } catch {
      message.error(t.common.error);
    }
  };

  // Open Add Channel modal
  const openAddChannelModal = () => {
    setChannelModalMode('add');
    setEditingChannel(null);
    setSelectedChannelType('line');
    channelModalForm.resetFields();
    channelModalForm.setFieldsValue({ channelType: 'line' });
    setChannelModalVisible(true);
  };

  // Open Edit Channel modal
  const openEditChannelModal = (channel: any) => {
    setChannelModalMode('edit');
    setEditingChannel(channel);
    setSelectedChannelType(channel.channelType);
    let config = channel.config || {};
    if (typeof config === 'string') {
      try { config = JSON.parse(config); } catch { config = {}; }
    }
    channelModalForm.resetFields();
    channelModalForm.setFieldsValue({
      channelType: channel.channelType,
      ...config,
    });
    setChannelModalVisible(true);
  };

  // Save channel (create or update)
  const handleChannelModalSave = async () => {
    setChannelModalSaving(true);
    try {
      const values = await channelModalForm.validateFields();
      const { channelType, ...configFields } = values;

      // Filter out masked values (don't overwrite secrets with masked placeholders)
      const config: Record<string, any> = {};
      for (const [key, val] of Object.entries(configFields)) {
        if (typeof val === 'string' && val.startsWith('****')) continue;
        config[key] = val;
      }

      if (channelModalMode === 'add') {
        await tenantPortalApi.createChannel({ channelType, config });
        message.success(t.common.savedSuccessfully);
      } else if (editingChannel) {
        await tenantPortalApi.updateChannel(editingChannel.id, { config });
        message.success(t.common.savedSuccessfully);
      }
      setChannelModalVisible(false);
      fetchChannels();
    } catch {
      message.error(t.common.error);
    } finally {
      setChannelModalSaving(false);
    }
  };

  // Determine the webhook URL for a given channel type & tenant
  const getWebhookUrl = (channelType: string): string => {
    // Tenant portal doesn't have tenant ID directly; webhook URL is shown from channel data
    return `${webhookBaseUrl}/api/v1/channelvex/webhook/${channelType}/...`;
  };

  if (loading) {
    return <div style={{ display: 'flex', justifyContent: 'center', padding: 80 }}><Spin size="large" /></div>;
  }

  return (
    <div>
      <Title level={3}>{t.tenantPortal?.settings || 'Settings'}</Title>

      <Tabs activeKey={activeTab} onChange={setActiveTab}>
        {/* General Tab */}
        <Tabs.TabPane tab={t.tenantPortal?.generalSettings || 'General'} key="general">
          <Card>
            <Form form={generalForm} layout="vertical" style={{ maxWidth: 600 }}>
              <Form.Item label={cv.tenantName || 'Tenant Name'} name="name" rules={[{ required: true }]}>
                <Input />
              </Form.Item>
              <Form.Item label={t.common.description} name="description">
                <TextArea rows={3} />
              </Form.Item>
              <Form.Item label={cv.defaultLocale || 'Default Locale'} name="defaultLocale">
                <Select showSearch optionFilterProp="children">
                  {locales.map((loc) => (
                    <Select.Option key={loc} value={loc}>{localeNames[loc]}</Select.Option>
                  ))}
                </Select>
              </Form.Item>
              <Button type="primary" icon={<SaveOutlined />} loading={savingGeneral} onClick={handleSaveGeneral}>
                {t.common.save}
              </Button>
            </Form>
          </Card>
        </Tabs.TabPane>

        {/* Channels Tab */}
        <Tabs.TabPane tab={t.tenantPortal?.channelSettings || 'Channels'} key="channels">
          <Card>
            <div style={{ marginBottom: 16 }}>
              <Button type="primary" icon={<PlusOutlined />} onClick={openAddChannelModal}>
                {cv.addChannel || 'Add Channel'}
              </Button>
            </div>

            {channels.length === 0 ? (
              <Empty description={cv.noChannels || 'No channels configured'} />
            ) : (
              <Space direction="vertical" style={{ width: '100%' }} size={16}>
                {channels.map((channel) => (
                  <Card
                    key={channel.id}
                    size="small"
                    title={
                      <Space>
                        <Tag color={
                          channel.channelType === 'line' ? 'green'
                          : channel.channelType === 'telegram' ? 'cyan'
                          : channel.channelType === 'webchat' ? 'purple'
                          : 'blue'
                        }>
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
                        <Button
                          type="text"
                          icon={<EditOutlined />}
                          size="small"
                          onClick={() => openEditChannelModal(channel)}
                        />
                        <Popconfirm
                          title={t.tenantPortal?.deleteDocumentConfirm || 'Delete this channel?'}
                          onConfirm={() => handleDeleteChannel(channel.id)}
                        >
                          <Button type="text" danger icon={<DeleteOutlined />} size="small" />
                        </Popconfirm>
                      </Space>
                    }
                  >
                    {/* Show masked config summary */}
                    {channel.channelType === 'line' && channel.config && (
                      <Space direction="vertical" size={4}>
                        <Text type="secondary">{tp?.accessTokenLabel || 'Access Token'}: {maskToken(channel.config.channelAccessToken)}</Text>
                        <Text type="secondary">{tp?.channelSecretLabel || 'Channel Secret'}: {maskToken(channel.config.channelSecret)}</Text>
                      </Space>
                    )}
                    {channel.channelType === 'whatsapp_cloud' && channel.config && (
                      <Space direction="vertical" size={4}>
                        <Text type="secondary">{tp?.phoneNumberIdLabel || 'Phone Number ID'}: {channel.config.phoneNumberId || '-'}</Text>
                        <Text type="secondary">{tp?.accessTokenLabel || 'Access Token'}: {maskToken(channel.config.accessToken)}</Text>
                      </Space>
                    )}
                    {channel.channelType === 'telegram' && channel.config && (
                      <Text type="secondary">{tp?.botTokenLabel || 'Bot Token'}: {maskToken(channel.config.botToken)}</Text>
                    )}
                    {channel.channelType === 'webchat' && channel.config && (
                      <Space direction="vertical" size={4}>
                        <Text type="secondary">{tp?.botNameLabel || 'Bot Name'}: {channel.config.botName || '-'}</Text>
                        <Text type="secondary">{tp?.themeColorLabel || 'Theme Color'}: {channel.config.themeColor || '-'}</Text>
                      </Space>
                    )}
                    {/* Webhook URL (if available) */}
                    {channel.webhookUrl && (
                      <div style={{ marginTop: 8 }}>
                        <Text type="secondary">{cv.webhookUrl || 'Webhook URL'}: </Text>
                        <Text copyable>{channel.webhookUrl}</Text>
                      </div>
                    )}
                  </Card>
                ))}
              </Space>
            )}
          </Card>

          {/* WebChat Integration - standalone section */}
          {channels.some(c => c.channelType === 'webchat') && tenantId && (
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
                      {`${window.location.origin}/chat/${tenantId}`}
                    </Text>
                    <Button
                      type="primary"
                      size="small"
                      onClick={() => window.open(`${window.location.origin}/chat/${tenantId}`, '_blank')}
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
                      {`${window.location.origin}/chat/${tenantId}?mode=widget`}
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
                      <Text copyable={{ text: `<script src="${window.location.origin}/widget.js" data-tenant="${tenantId}" data-url="${window.location.origin}"></script>` }}>
                        {`<script src="${window.location.origin}/widget.js" data-tenant="${tenantId}" data-url="${window.location.origin}"></script>`}
                      </Text>
                    </pre>
                  </Card>
                </Col>
              </Row>
            </Card>
          )}

          {/* Channel Add/Edit Modal */}
          <Modal
            title={channelModalMode === 'add' ? (cv.addChannel || 'Add Channel') : (cv.editChannel || 'Edit Channel')}
            open={channelModalVisible}
            onCancel={() => setChannelModalVisible(false)}
            onOk={handleChannelModalSave}
            confirmLoading={channelModalSaving}
            destroyOnClose
            width={520}
          >
            <Form form={channelModalForm} layout="vertical">
              {channelModalMode === 'add' && (
                <Form.Item name="channelType" label={cv.channelType || 'Channel Type'} rules={[{ required: true }]}>
                  <Select onChange={(v: string) => setSelectedChannelType(v)}>
                    {CHANNEL_TYPES.map(ct => (
                      <Select.Option key={ct.value} value={ct.value}>{ct.label}</Select.Option>
                    ))}
                  </Select>
                </Form.Item>
              )}

              {/* LINE config fields */}
              {selectedChannelType === 'line' && (
                <>
                  <Form.Item name="channelAccessToken" label={cv.lineAccessToken || 'Channel Access Token'}>
                    <Input.Password placeholder={cv.lineAccessTokenPlaceholder || 'Enter LINE channel access token'} />
                  </Form.Item>
                  <Form.Item name="channelSecret" label={cv.lineChannelSecret || 'Channel Secret'}>
                    <Input.Password placeholder={cv.lineChannelSecretPlaceholder || 'Enter LINE channel secret'} />
                  </Form.Item>
                </>
              )}

              {/* WhatsApp config fields */}
              {selectedChannelType === 'whatsapp_cloud' && (
                <>
                  <Form.Item name="phoneNumberId" label={cv.whatsappPhoneNumberId || 'Phone Number ID'}>
                    <Input placeholder={cv.whatsappPhoneNumberIdPlaceholder || 'Enter phone number ID'} />
                  </Form.Item>
                  <Form.Item name="accessToken" label={cv.whatsappAccessToken || 'Access Token'}>
                    <Input.Password placeholder={cv.whatsappAccessTokenPlaceholder || 'Enter access token'} />
                  </Form.Item>
                  <Form.Item name="verifyToken" label={cv.whatsappVerifyToken || 'Verify Token'}>
                    <Input placeholder={cv.whatsappVerifyTokenPlaceholder || 'Enter verify token'} />
                  </Form.Item>
                  <Form.Item name="appSecret" label={cv.whatsappAppSecret || 'App Secret'}>
                    <Input.Password placeholder={tp?.enterAppSecret || 'Enter app secret'} />
                  </Form.Item>
                </>
              )}

              {/* Telegram config fields */}
              {selectedChannelType === 'telegram' && (
                <Form.Item name="botToken" label={cv.telegramBotToken || 'Bot Token'}>
                  <Input.Password placeholder={cv.telegramBotTokenPlaceholder || 'Enter Telegram Bot API token from @BotFather'} />
                </Form.Item>
              )}

              {/* WebChat config fields */}
              {selectedChannelType === 'webchat' && (
                <>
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
                </>
              )}
            </Form>
          </Modal>
        </Tabs.TabPane>

        {/* AI Settings Tab */}
        <Tabs.TabPane tab={t.tenantPortal?.aiSettingsTab || 'AI Settings'} key="ai">
          <Card>
            <Form form={aiForm} layout="vertical" style={{ maxWidth: 600 }}>
              <Form.Item label={cv.systemPrompt || 'System Prompt'}>
                <div style={{ marginBottom: 8 }}>
                  <Select
                    placeholder={cv.loadPreset || 'Load a preset...'}
                    allowClear
                    style={{ width: '100%' }}
                    onChange={(key: string) => {
                      if (key && SYSTEM_PROMPT_PRESETS[key]) {
                        const locale = defaultLocale || 'en';
                        const presetPrompts = SYSTEM_PROMPT_PRESETS[key].prompts;
                        const promptTemplate = presetPrompts[locale] || presetPrompts['en'];
                        const prompt = promptTemplate.replace(/\{\{company_name\}\}/g, tenantName || 'Our Company');
                        aiForm.setFieldsValue({ systemPrompt: prompt });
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
              <Form.Item label={cv.memoryWindowSize || 'Memory Window'} name="memoryWindowSize">
                <InputNumber min={1} max={50} style={{ width: '100%' }} />
              </Form.Item>
              <Button type="primary" icon={<SaveOutlined />} loading={savingAi} onClick={handleSaveAi}>
                {t.common.save}
              </Button>
            </Form>
          </Card>
        </Tabs.TabPane>

        {/* Handoff Rules Tab */}
        <Tabs.TabPane tab={t.tenantPortal?.handoffSettingsTab || 'Handoff Rules'} key="handoff">
          <Card>
            <Form form={handoffForm} layout="vertical" style={{ maxWidth: 600 }}>
              <Form.Item label={cv.confidenceThreshold || 'Confidence Threshold'} name="confidenceThreshold">
                <Slider min={0} max={1} step={0.05} marks={{ 0: '0', 0.5: '0.5', 1: '1' }} />
              </Form.Item>
              <Form.Item label={cv.handoffKeywords || 'Handoff Keywords'} name="handoffKeywords"
                extra={tp?.keywordsExtra || 'Comma-separated list of keywords that trigger handoff'}>
                <Input placeholder="help, agent, human, support" />
              </Form.Item>
              <Form.Item label={tp?.profanityWordsLabel || 'Profanity Words'} name="profanityWords"
                extra={tp?.profanityExtra || 'Comma-separated list of profanity words that trigger handoff'}>
                <Input placeholder="word1, word2" />
              </Form.Item>
              <Form.Item label={cv.handoffMessageLabel || 'Handoff Message'} name="handoffMessage">
                <TextArea rows={3} placeholder={cv.handoffMessagePlaceholder} />
              </Form.Item>
              <Form.Item label={cv.teamsWebhookUrl || 'Teams Webhook URL'} name="teamsWebhookUrl">
                <Input placeholder={cv.teamsWebhookUrlPlaceholder} />
              </Form.Item>
              <Form.Item label={cv.slackBotToken || 'Slack Bot Token'} name="slackBotToken">
                <Input />
              </Form.Item>
              <Form.Item label={cv.slackChannelId || 'Slack Channel ID'} name="slackChannelId">
                <Input />
              </Form.Item>
              <Button type="primary" icon={<SaveOutlined />} loading={savingHandoff} onClick={handleSaveHandoff}>
                {t.common.save}
              </Button>
            </Form>
          </Card>
        </Tabs.TabPane>

        {/* Storage OAuth Tab */}
        <Tabs.TabPane tab={<span><CloudServerOutlined /> {tp?.storageSettings || 'Storage'}</span>} key="storage">
          <Card>
            <Form form={storageForm} layout="vertical" style={{ maxWidth: 600 }}>
              <Title level={5}>{tp?.googleDrive || 'Google Drive'}</Title>
              <Form.Item label={tp?.oauthClientId || 'Client ID'} name="googleOAuthClientId">
                <Input placeholder={tp?.googleOAuthClientIdPlaceholder || 'Google OAuth Client ID'} />
              </Form.Item>
              <Form.Item label={tp?.oauthClientSecret || 'Client Secret'} name="googleOAuthClientSecret">
                <Input.Password placeholder={tp?.googleOAuthClientSecretPlaceholder || 'Google OAuth Client Secret'} />
              </Form.Item>
              <Divider />
              <Title level={5}>{tp?.oneDrive || 'OneDrive'}</Title>
              <Form.Item label={tp?.oauthClientId || 'Client ID'} name="azureOAuthClientId">
                <Input placeholder={tp?.azureOAuthClientIdPlaceholder || 'Azure OAuth Client ID'} />
              </Form.Item>
              <Form.Item label={tp?.oauthClientSecret || 'Client Secret'} name="azureOAuthClientSecret">
                <Input.Password placeholder={tp?.azureOAuthClientSecretPlaceholder || 'Azure OAuth Client Secret'} />
              </Form.Item>
              <Button type="primary" icon={<SaveOutlined />} loading={savingStorage} onClick={handleSaveStorage}>
                {t.common.save}
              </Button>
            </Form>
          </Card>
        </Tabs.TabPane>
      </Tabs>
    </div>
  );
}
