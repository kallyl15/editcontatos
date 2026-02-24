/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useMemo } from 'react';
import { Users, Edit3, Download, Smartphone, AlertTriangle, Check, ArrowRight, UserPlus, Info } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { Contact } from './types';
import { generateVCard, downloadVCard } from './utils/vcard';

// Mock data for demo mode
const MOCK_CONTACTS = [
  { name: ['João Silva'], tel: ['+55 11 99999-0001'] },
  { name: ['Maria Oliveira'], tel: ['+55 21 98888-0002'] },
  { name: ['Carlos Souza'], tel: ['+55 31 97777-0003'] },
  { name: ['Ana Pereira'], tel: ['+55 41 96666-0004'] },
  { name: ['Pedro Santos'], tel: ['+55 51 95555-0005'] },
];

export default function App() {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [baseName, setBaseName] = useState('');
  const [autoNumber, setAutoNumber] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSupported, setIsSupported] = useState(true);

  // Check for API support on mount
  useState(() => {
    if (!('contacts' in navigator && 'ContactsManager' in window)) {
      setIsSupported(false);
    }
  });

  const handleSelectContacts = async () => {
    setError(null);
    try {
      // @ts-ignore - navigator.contacts is experimental
      const selectedContacts = await navigator.contacts.select(['name', 'tel'], { multiple: true });
      
      if (selectedContacts.length === 0) {
        setError('Nenhum contato selecionado.');
        return;
      }

      const formattedContacts: Contact[] = selectedContacts.map((c: any, index: number) => ({
        id: `contact-${index}-${Date.now()}`,
        originalName: c.name?.[0] || 'Sem Nome',
        tel: c.tel || [],
        newName: c.name?.[0] || 'Sem Nome',
      }));

      setContacts(formattedContacts);
      setStep(2);
    } catch (err) {
      console.error(err);
      setError('Erro ao acessar contatos. Verifique se você concedeu permissão ou se o recurso está ativado.');
    }
  };

  const handleDemoMode = () => {
    const formattedContacts: Contact[] = MOCK_CONTACTS.map((c, index) => ({
      id: `mock-${index}`,
      originalName: c.name[0],
      tel: c.tel,
      newName: c.name[0],
    }));
    setContacts(formattedContacts);
    setStep(2);
  };

  // Live Preview Logic
  const processedContacts = useMemo(() => {
    if (!baseName) return contacts;

    return contacts.map((contact, index) => {
      let newName = baseName;
      if (autoNumber) {
        newName = `${baseName} ${index + 1}`;
      }
      return { ...contact, newName };
    });
  }, [contacts, baseName, autoNumber]);

  const handleGenerateFile = () => {
    if (processedContacts.length === 0) return;
    setStep(3);
  };

  const handleDownload = () => {
    const vcardContent = generateVCard(processedContacts);
    downloadVCard(vcardContent, 'contatos_atualizados.vcf');
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 font-sans selection:bg-indigo-100 selection:text-indigo-900">
      <div className="max-w-md mx-auto min-h-screen flex flex-col bg-white shadow-xl overflow-hidden">
        
        {/* Header */}
        <header className="bg-indigo-600 text-white p-6 pt-12 pb-8 rounded-b-[2rem] shadow-lg z-10 relative">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <div className="p-2 bg-white/20 rounded-lg backdrop-blur-sm">
                <Users className="w-6 h-6 text-white" />
              </div>
              <h1 className="text-xl font-bold tracking-tight">Editor em Massa</h1>
            </div>
            <div className="text-xs font-medium bg-indigo-500/50 px-3 py-1 rounded-full border border-indigo-400/30">
              Passo {step} de 3
            </div>
          </div>
          <p className="text-indigo-100 text-sm leading-relaxed opacity-90">
            Renomeie seus contatos de forma rápida e organizada para WhatsApp Business e iOS.
          </p>
        </header>

        {/* Main Content */}
        <main className="flex-1 p-6 relative">
          <AnimatePresence mode="wait">
            
            {/* STEP 1: LANDING */}
            {step === 1 && (
              <motion.div
                key="step1"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
                className="space-y-6"
              >
                {/* iOS Warning Card */}
                <div className="bg-amber-50 border border-amber-200 rounded-2xl p-5 shadow-sm">
                  <div className="flex items-start gap-3">
                    <AlertTriangle className="w-6 h-6 text-amber-600 shrink-0 mt-0.5" />
                    <div>
                      <h3 className="font-semibold text-amber-900 text-sm mb-1">Usuários de iPhone (iOS)</h3>
                      <p className="text-xs text-amber-800 leading-relaxed">
                        Para usar esta ferramenta, você precisa ativar uma função experimental no Safari:
                      </p>
                      <ol className="mt-3 space-y-2 text-xs text-amber-900 font-medium">
                        <li className="flex items-center gap-2">
                          <span className="w-5 h-5 rounded-full bg-amber-200 flex items-center justify-center text-[10px]">1</span>
                          Ajustes {'>'} Safari {'>'} Avançado
                        </li>
                        <li className="flex items-center gap-2">
                          <span className="w-5 h-5 rounded-full bg-amber-200 flex items-center justify-center text-[10px]">2</span>
                          Feature Flags
                        </li>
                        <li className="flex items-center gap-2">
                          <span className="w-5 h-5 rounded-full bg-amber-200 flex items-center justify-center text-[10px]">3</span>
                          Ative "Contact Picker API"
                        </li>
                      </ol>
                    </div>
                  </div>
                </div>

                {error && (
                  <div className="bg-red-50 border border-red-200 text-red-700 p-4 rounded-xl text-sm flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4" />
                    {error}
                  </div>
                )}

                <div className="space-y-3 pt-4">
                  <button
                    onClick={handleSelectContacts}
                    disabled={!isSupported}
                    className="w-full bg-indigo-600 hover:bg-indigo-700 active:scale-95 transition-all text-white font-semibold py-4 px-6 rounded-xl shadow-indigo-200 shadow-lg flex items-center justify-center gap-3 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <UserPlus className="w-5 h-5" />
                    Selecionar Contatos
                  </button>
                  
                  {!isSupported && (
                    <button
                      onClick={handleDemoMode}
                      className="w-full bg-white border border-slate-200 text-slate-600 hover:bg-slate-50 font-medium py-3 px-6 rounded-xl flex items-center justify-center gap-2 text-sm transition-colors"
                    >
                      <Info className="w-4 h-4" />
                      Modo Demo (Teste no PC)
                    </button>
                  )}
                </div>
                
                <p className="text-center text-xs text-slate-400 mt-8">
                  Seus dados são processados apenas no seu dispositivo. Nenhuma informação é enviada para servidores.
                </p>
              </motion.div>
            )}

            {/* STEP 2: EDITING */}
            {step === 2 && (
              <motion.div
                key="step2"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                className="space-y-6 h-full flex flex-col"
              >
                <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4 sticky top-0 z-20">
                  <div>
                    <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">
                      Novo Nome Base
                    </label>
                    <div className="relative">
                      <input
                        type="text"
                        value={baseName}
                        onChange={(e) => setBaseName(e.target.value)}
                        placeholder="Ex: Cliente VIP"
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all"
                      />
                      <Edit3 className="w-4 h-4 text-slate-400 absolute right-4 top-1/2 -translate-y-1/2" />
                    </div>
                  </div>

                  <label className="flex items-center gap-3 p-3 rounded-xl border border-slate-100 bg-slate-50 cursor-pointer hover:bg-slate-100 transition-colors">
                    <div className={`w-5 h-5 rounded border flex items-center justify-center transition-colors ${autoNumber ? 'bg-indigo-600 border-indigo-600' : 'bg-white border-slate-300'}`}>
                      {autoNumber && <Check className="w-3.5 h-3.5 text-white" />}
                    </div>
                    <input
                      type="checkbox"
                      checked={autoNumber}
                      onChange={(e) => setAutoNumber(e.target.checked)}
                      className="hidden"
                    />
                    <span className="text-sm font-medium text-slate-700">Adicionar numeração (1, 2, 3...)</span>
                  </label>
                </div>

                <div className="flex-1 overflow-y-auto min-h-[300px] max-h-[50vh] pr-1 custom-scrollbar">
                  <div className="flex items-center justify-between mb-2 px-1">
                    <span className="text-xs font-semibold text-slate-400 uppercase">Preview ({processedContacts.length})</span>
                  </div>
                  <div className="space-y-2">
                    {processedContacts.map((contact, idx) => (
                      <div key={contact.id} className="bg-white border border-slate-100 rounded-xl p-3 flex items-center justify-between group hover:border-indigo-100 transition-colors">
                        <div className="min-w-0">
                          <div className="font-medium text-slate-900 truncate flex items-center gap-2">
                            {contact.newName}
                            {contact.newName !== contact.originalName && (
                              <span className="text-[10px] bg-indigo-50 text-indigo-600 px-1.5 py-0.5 rounded border border-indigo-100">Novo</span>
                            )}
                          </div>
                          <div className="text-xs text-slate-400 truncate mt-0.5">
                            Original: {contact.originalName} • {contact.tel[0] || 'Sem número'}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="pt-2 sticky bottom-0 bg-white pb-6">
                  <button
                    onClick={handleGenerateFile}
                    className="w-full bg-indigo-600 hover:bg-indigo-700 active:scale-95 transition-all text-white font-semibold py-4 px-6 rounded-xl shadow-lg shadow-indigo-200 flex items-center justify-center gap-2"
                  >
                    Gerar Arquivo de Atualização
                    <ArrowRight className="w-5 h-5" />
                  </button>
                  <button
                    onClick={() => setStep(1)}
                    className="w-full mt-3 text-slate-500 text-sm font-medium hover:text-slate-700 py-2"
                  >
                    Voltar
                  </button>
                </div>
              </motion.div>
            )}

            {/* STEP 3: EXPORT */}
            {step === 3 && (
              <motion.div
                key="step3"
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="space-y-8 text-center py-8"
              >
                <div className="w-20 h-20 bg-green-100 text-green-600 rounded-full flex items-center justify-center mx-auto mb-6">
                  <Check className="w-10 h-10" />
                </div>

                <div className="space-y-2">
                  <h2 className="text-2xl font-bold text-slate-900">Tudo pronto!</h2>
                  <p className="text-slate-500">
                    Seu arquivo com {processedContacts.length} contatos atualizados foi gerado.
                  </p>
                </div>

                <button
                  onClick={handleDownload}
                  className="w-full bg-green-600 hover:bg-green-700 active:scale-95 transition-all text-white font-bold py-5 px-6 rounded-2xl shadow-xl shadow-green-200 flex items-center justify-center gap-3 text-lg animate-pulse"
                >
                  <Download className="w-6 h-6" />
                  Baixar Arquivo .vcf
                </button>

                <div className="bg-slate-50 rounded-2xl p-6 text-left border border-slate-100">
                  <h3 className="font-semibold text-slate-900 mb-4 flex items-center gap-2">
                    <Smartphone className="w-5 h-5 text-indigo-600" />
                    Como instalar no iPhone:
                  </h3>
                  <ol className="space-y-4 text-sm text-slate-600">
                    <li className="flex gap-3">
                      <span className="w-6 h-6 rounded-full bg-white border border-slate-200 flex items-center justify-center text-xs font-bold text-slate-700 shrink-0">1</span>
                      <span>Clique no botão acima para baixar o arquivo <strong>contatos_atualizados.vcf</strong>.</span>
                    </li>
                    <li className="flex gap-3">
                      <span className="w-6 h-6 rounded-full bg-white border border-slate-200 flex items-center justify-center text-xs font-bold text-slate-700 shrink-0">2</span>
                      <span>Abra o arquivo baixado. O iOS perguntará se deseja adicionar os contatos.</span>
                    </li>
                    <li className="flex gap-3">
                      <span className="w-6 h-6 rounded-full bg-white border border-slate-200 flex items-center justify-center text-xs font-bold text-slate-700 shrink-0">3</span>
                      <span>Toque em <strong>"Adicionar Todos os {processedContacts.length} Contatos"</strong> e depois em <strong>"Atualizar Contatos"</strong> (Merge).</span>
                    </li>
                  </ol>
                </div>

                <button
                  onClick={() => {
                    setStep(1);
                    setContacts([]);
                    setBaseName('');
                    setAutoNumber(false);
                  }}
                  className="text-indigo-600 font-medium text-sm hover:underline"
                >
                  Começar novo processo
                </button>
              </motion.div>
            )}

          </AnimatePresence>
        </main>
      </div>
    </div>
  );
}

