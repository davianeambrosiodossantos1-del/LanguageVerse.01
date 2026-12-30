import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Send, Sparkles } from 'lucide-react';
import daviImage from '@/assets/davi-neutra.jpg';
import { supabase } from '@/lib/supabase';
import { labelForLanguage, type Profile } from '@/lib/types';
import { askDavi, type ChatTurn } from '@/lib/daviAi';
import { loadChatHistory, saveChatMessage, toChatMessages, type ChatMessage } from '@/lib/daviEngine';
import { findOpenQuizByTopic, saveDoubtQuiz, scheduleFirstRelease, nextDailySlot } from '@/lib/doubtQuizzes';

export default function DaviTab({ profile }: { profile: Profile }) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [isDaviTyping, setIsDaviTyping] = useState(false);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  const language = labelForLanguage(profile.learning_language);

  useEffect(() => {
    if (!supabase) return;
    let isMounted = true;
    void (async () => {
      const history = await loadChatHistory(profile.id);
      if (!isMounted) return;
      if (history.length > 0) {
        setMessages(toChatMessages(history));
      } else {
        const greeting = `Oi, ${profile.display_name}! Que bom ter você aqui. Pergunte qualquer coisa sobre ${language} — saudações, números, família, comidas ou verbos do dia a dia — que eu te explico com calma e exemplos.`;
        setMessages([{ id: 'greeting', sender: 'davi', text: greeting }]);
        void saveChatMessage('davi', greeting, profile.id);
      }
    })();
    return () => { isMounted = false; };
  }, [profile.id, profile.display_name, language]);

  useEffect(() => {
    const node = scrollRef.current;
    if (node) node.scrollTop = node.scrollHeight;
  }, [messages, isDaviTyping]);

  const handleSend = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const text = chatInput.trim();
    if (!text || isDaviTyping) return;
    setChatInput('');
    setMessages((current) => [...current, { id: 'user-' + Date.now(), sender: 'user', text }]);
    void saveChatMessage('user', text, profile.id);
    setIsDaviTyping(true);

    const historyForAi: ChatTurn[] = [...messages, { id: 'pending', sender: 'user' as const, text }].slice(-12)
      .map((message) => ({ role: message.sender, text: message.text }));
    let reply: string;
    try {
      const result = await askDavi({
        history: historyForAi,
        displayName: profile.display_name,
        targetLanguage: language,
        nativeLanguage: labelForLanguage(profile.native_language) || 'português',
        generateQuiz: true,
        doubt: text,
      });
      reply = result.reply ?? 'Tive um probleminha para responder agora. Pode tentar de novo em instantes?';

      if (result.quiz) {
        const topicKey = result.quiz.topicTitle.trim().toLowerCase();
        const openQuiz = await findOpenQuizByTopic(profile.id, topicKey);
        if (openQuiz) {
          reply += `\n\nVi que você já tem um quiz guardado sobre esse mesmo tema. Ele vai aparecer entre as aulas na hora certa — assim você reforça a dúvida sem pressa.`;
        } else {
          const saved = await saveDoubtQuiz(profile.id, { doubt: result.quiz.doubt, topicTitle: result.quiz.topicTitle, topicKey, questions: result.quiz.questions }, scheduleFirstRelease());
          if (saved) {
            reply += `\n\nGuardei um quiz sobre a sua dúvida no cofre de revisões. Ele vai aparecer entre as aulas em alguns dias, no momento certo para você fixar o conteúdo.`;
          }
        }
      }
    } catch {
      reply = 'Tive um probleminha para responder agora. Pode tentar de novo em instantes?';
    }
    setMessages((current) => [...current, { id: 'davi-' + Date.now(), sender: 'davi', text: reply }]);
    void saveChatMessage('davi', reply, profile.id);
    setIsDaviTyping(false);
  };

  return (
    <div className="davi-page">
      <section className="davi-page-heading">
        <div>
          <div className="eyebrow"><span className="online-dot" /> Davi está online</div>
          <h1>Vamos conversar, <em>{profile.display_name}?</em></h1>
          <p>Sem pressa. Cada frase é um passo em direção ao seu novo idioma.</p>
        </div>
        <div className="language-chip"><Sparkles size={15} /> Aprendendo {language}</div>
      </section>
      <section className="chat-card">
        <div className="chat-header">
          <div className="chat-davi-avatar"><img src={daviImage} alt="Davi" /></div>
          <div><strong>Davi</strong><span>Seu espaço de prática</span></div>
          <div className="chat-header-status"><span className="online-dot" /> online</div>
        </div>
        <div className="messages" aria-live="polite" ref={scrollRef}>
          {messages.map((message) => (
            <div className={message.sender === 'davi' ? 'message-row' : 'message-row user-row'} key={message.id}>
              {message.sender === 'davi' && <img src={daviImage} alt="Davi" />}
              <div className={message.sender === 'davi' ? 'message-bubble' : 'message-bubble user-bubble'}>
                {message.text.split('\n').map((line, index) => <span key={index}>{line}<br /></span>)}
              </div>
            </div>
          ))}
          {isDaviTyping && (
            <div className="message-row">
              <img src={daviImage} alt="Davi" />
              <div className="message-bubble">Davi está digitando<span className="reading-dots"><span /><span /><span /></span></div>
            </div>
          )}
        </div>
        <form className="chat-composer" onSubmit={handleSend}>
          <input
            value={chatInput}
            onChange={(event) => setChatInput(event.target.value)}
            placeholder="Pergunte à Davi sobre o seu idioma..."
            aria-label="Mensagem para a Davi"
          />
          <button type="submit" aria-label="Enviar mensagem"><Send size={18} /></button>
        </form>
      </section>
    </div>
  );
}
