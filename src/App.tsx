/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import {
  Users, Edit3, Download, Smartphone, AlertTriangle,
  Check, ArrowRight, UserPlus, Info, Search, X,
  Trash2, RotateCcw, Sparkles, Phone, Upload, FileUp
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { Contact } from './types';
import { generateVCard, downloadVCard, parseVCard, readFileAsText } from './utils/vcard';

// Mock data for demo mode
const MOCK_CONTACTS: { name: string[]; tel: string[] }[] = [
  { name: ['João Silva'], tel: ['+55 11 99999-0001'] },
  { name: ['Maria Oliveira'], tel: ['+55 21 98888-0002'] },
  { name: ['Carlos Souza'], tel: ['+55 31 97777-0003'] },
  { name: ['Ana Pereira'], tel: ['+55 41 96666-0004'] },
  { name: ['Pedro Santos'], tel: ['+55 51 95555-0005'] },
  { name: ['Fernanda Lima'], tel: ['+55 61 94444-0006'] },
  { name: ['Lucas Costa'], tel: ['+55 71 93333-0007'] },
  { name: ['Juliana Rocha'], tel: ['+55 81 92222-0008'] },
];

export default function App() {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [baseName, setBaseName] = useState('');
  const [autoNumber, setAutoNumber] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [editingContactId, setEditingContactId] = useState<string | null>(null);
  const [applyMode, setApplyMode] = useState<'all' | 'individual'>('all');
  const [isLoading, setIsLoading] = useState(false);
  const [fallbackUrl, setFallbackUrl] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Check for Contact Picker API support
  const isContactPickerSupported = useMemo(() => {
    return 'contacts' in navigator && 'ContactsManager' in window;
  }, []);

  // Handle VCF file import
  const handleFileImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setError(null);
    setIsLoading(true);

    try {
      const content = await readFileAsText(file);
      const parsed = parseVCard(content);

      if (parsed.length === 0) {
        setError('Nenhum contato encontrado no arquivo. Verifique se é um arquivo .vcf válido.');
        setIsLoading(false);
        return;
      }

      // Merge with existing contacts
      setContacts((prev) => {
        const existingPhones = new Set(prev.flatMap((c) => c.tel));
        const uniqueNew = parsed.filter(
          (nc) => nc.tel.length === 0 || !nc.tel.some((t) => existingPhones.has(t))
        );
        return [...prev, ...uniqueNew];
      });

      setStep(2);
    } catch (err) {
      console.error(err);
      setError('Erro ao ler o arquivo. Verifique se é um arquivo .vcf válido.');
    } finally {
      setIsLoading(false);
      // Reset file input so same file can be selected again
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  // Handle Contact Picker API (if available)
  const handleContactPicker = async () => {
    if (!isContactPickerSupported) return;
    setError(null);
    try {
      // @ts-ignore
      const selectedContacts = await navigator.contacts.select(['name', 'tel'], { multiple: true });
      if (selectedContacts.length === 0) {
        setError('Nenhum contato selecionado.');
        return;
      }

      const newContacts: Contact[] = selectedContacts.map((c: any, index: number) => ({
        id: `contact-${Date.now()}-${index}-${Math.random().toString(36).substr(2, 5)}`,
        originalName: c.name?.[0] || 'Sem Nome',
        tel: c.tel || [],
        newName: c.name?.[0] || 'Sem Nome',
      }));

      setContacts((prev) => {
        const existingPhones = new Set(prev.flatMap((c) => c.tel));
        const uniqueNew = newContacts.filter(
          (nc) => !nc.tel.some((t) => existingPhones.has(t))
        );
        return [...prev, ...uniqueNew];
      });

      setStep(2);
    } catch (err) {
      console.error(err);
      setError('Erro ao acessar contatos. Tente importar um arquivo .vcf.');
    }
  };

  const handleDemoMode = () => {
    const formattedContacts: Contact[] = MOCK_CONTACTS.map((c, index) => ({
      id: `mock-${Date.now()}-${index}`,
      originalName: c.name[0],
      tel: c.tel,
      newName: c.name[0],
    }));
    setContacts(formattedContacts);
    setStep(2);
  };

  // Apply base name to all contacts
  const applyBaseNameToAll = useCallback(() => {
    if (!baseName.trim()) return;
    setContacts((prev) =>
      prev.map((contact, index) => ({
        ...contact,
        newName: autoNumber ? `${baseName.trim()} ${index + 1}` : baseName.trim(),
      }))
    );
  }, [baseName, autoNumber]);

  const updateContactName = useCallback((id: string, newName: string) => {
    setContacts((prev) =>
      prev.map((c) => (c.id === id ? { ...c, newName } : c))
    );
  }, []);

  const removeContact = useCallback((id: string) => {
    setContacts((prev) => prev.filter((c) => c.id !== id));
  }, []);

  const resetAllNames = useCallback(() => {
    setContacts((prev) =>
      prev.map((c) => ({ ...c, newName: c.originalName }))
    );
    setBaseName('');
    setAutoNumber(false);
  }, []);

  const filteredContacts = useMemo(() => {
    if (!searchQuery.trim()) return contacts;
    const q = searchQuery.toLowerCase();
    return contacts.filter(
      (c) =>
        c.originalName.toLowerCase().includes(q) ||
        c.newName?.toLowerCase().includes(q) ||
        c.tel.some((t) => t.includes(q))
    );
  }, [contacts, searchQuery]);

  const changedCount = useMemo(
    () => contacts.filter((c) => c.newName !== c.originalName).length,
    [contacts]
  );

  const noPhoneCount = useMemo(
    () => contacts.filter((c) => !c.tel || c.tel.length === 0 || c.tel.every(t => !t.trim())).length,
    [contacts]
  );

  const handleGenerateFile = () => {
    if (contacts.length === 0) return;
    setStep(3);
  };

  const handleDownload = async () => {
    const vcardContent = generateVCard(contacts);
    const result = await downloadVCard(vcardContent, 'contatos_atualizados.vcf');

    if (result === 'fallback') {
      // Create a visible blob URL as last resort
      const bom = '\uFEFF';
      const blob = new Blob([bom + vcardContent], { type: 'text/vcard;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      setFallbackUrl(url);
    }
  };

  return (
    <div className="min-h-screen bg-[#0f0f1a] text-white font-sans selection:bg-indigo-500/30 selection:text-white">
      <div className="max-w-md mx-auto min-h-screen flex flex-col relative overflow-hidden">

        {/* Background Gradient Orbs */}
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[500px] h-[500px] bg-indigo-600/20 rounded-full blur-[120px] pointer-events-none" />
        <div className="absolute bottom-0 right-0 w-[300px] h-[300px] bg-purple-600/15 rounded-full blur-[100px] pointer-events-none" />

        {/* Hidden file input */}
        <input
          ref={fileInputRef}
          type="file"
          accept=".vcf,text/vcard,text/x-vcard"
          onChange={handleFileImport}
          className="hidden"
          id="file-input"
        />

        {/* Header */}
        <header className="relative z-10 px-6 pt-14 pb-8">
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-3">
              <div className="p-2.5 bg-indigo-500/20 rounded-2xl border border-indigo-500/20">
                <Users className="w-6 h-6 text-indigo-400" />
              </div>
              <div>
                <h1 className="text-xl font-bold tracking-tight">EditContatos</h1>
                <p className="text-xs text-white/40 font-medium">Editor em Massa</p>
              </div>
            </div>
            <div className="glass px-3.5 py-1.5 rounded-full text-xs font-semibold text-indigo-300">
              {step}/3
            </div>
          </div>

          {/* Step Indicator */}
          <div className="flex gap-2">
            {[1, 2, 3].map((s) => (
              <div
                key={s}
                className={`h-1 flex-1 rounded-full transition-all duration-500 ${s <= step
                  ? 'bg-gradient-to-r from-indigo-500 to-purple-500'
                  : 'bg-white/10'
                  }`}
              />
            ))}
          </div>
        </header>

        {/* Main Content */}
        <main className="flex-1 px-6 pb-8 relative z-10">
          <AnimatePresence mode="wait">

            {/* === STEP 1: LANDING === */}
            {step === 1 && (
              <motion.div
                key="step1"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
                transition={{ duration: 0.3 }}
                className="space-y-6"
              >
                {/* Hero */}
                <div className="text-center py-6">
                  <div className="w-20 h-20 mx-auto mb-6 rounded-3xl bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center shadow-2xl shadow-indigo-500/30 float">
                    <Edit3 className="w-9 h-9 text-white" />
                  </div>
                  <h2 className="text-2xl font-extrabold gradient-text mb-2">
                    Renomeie em Massa
                  </h2>
                  <p className="text-white/50 text-sm leading-relaxed max-w-[280px] mx-auto">
                    Importe seus contatos, defina novos nomes e exporte um arquivo .vcf pronto para importar.
                  </p>
                </div>

                {/* How to export contacts guide */}
                <div className="glass rounded-2xl p-5 space-y-3">
                  <div className="flex items-center gap-3 mb-1">
                    <div className="p-2 bg-indigo-500/20 rounded-xl">
                      <Info className="w-4 h-4 text-indigo-400" />
                    </div>
                    <span className="text-sm font-semibold text-white/80">Como exportar seus contatos</span>
                  </div>
                  <ol className="space-y-2 text-xs text-white/50 pl-1">
                    <li className="flex items-start gap-2">
                      <span className="w-5 h-5 rounded-full bg-white/10 flex items-center justify-center text-[10px] font-bold text-white/80 shrink-0 mt-0.5">1</span>
                      <span>Abra o app <strong className="text-white/70">Contatos</strong> no seu celular</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="w-5 h-5 rounded-full bg-white/10 flex items-center justify-center text-[10px] font-bold text-white/80 shrink-0 mt-0.5">2</span>
                      <span><strong className="text-white/70">Selecione</strong> os contatos que deseja renomear</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="w-5 h-5 rounded-full bg-white/10 flex items-center justify-center text-[10px] font-bold text-white/80 shrink-0 mt-0.5">3</span>
                      <span>Toque em <strong className="text-white/70">Compartilhar</strong> e escolha <strong className="text-white/70">"Salvar em Arquivos"</strong></span>
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="w-5 h-5 rounded-full bg-white/10 flex items-center justify-center text-[10px] font-bold text-white/80 shrink-0 mt-0.5">4</span>
                      <span>Volte aqui e toque em <strong className="text-white/70">"Importar arquivo .vcf"</strong> abaixo</span>
                    </li>
                  </ol>
                </div>

                {/* Error */}
                <AnimatePresence>
                  {error && (
                    <motion.div
                      initial={{ opacity: 0, y: -10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -10 }}
                      className="bg-red-500/10 border border-red-500/20 text-red-300 p-4 rounded-xl text-sm flex items-center gap-2"
                    >
                      <AlertTriangle className="w-4 h-4 shrink-0" />
                      {error}
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* Actions */}
                <div className="space-y-3 pt-2">
                  {/* Primary: Import VCF file */}
                  <button
                    id="btn-import-vcf"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={isLoading}
                    className="w-full bg-gradient-to-r from-indigo-600 to-indigo-500 hover:from-indigo-500 hover:to-indigo-400 active:scale-[0.97] transition-all text-white font-semibold py-4 px-6 rounded-2xl shadow-xl shadow-indigo-500/20 flex items-center justify-center gap-3 disabled:opacity-50 pulse-glow"
                  >
                    {isLoading ? (
                      <>
                        <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                        Importando...
                      </>
                    ) : (
                      <>
                        <Upload className="w-5 h-5" />
                        Importar arquivo .vcf
                      </>
                    )}
                  </button>

                  {/* Secondary: Contact Picker (if available) */}
                  {isContactPickerSupported && (
                    <button
                      id="btn-contact-picker"
                      onClick={handleContactPicker}
                      className="w-full glass text-white/70 hover:text-white font-medium py-3.5 px-6 rounded-2xl flex items-center justify-center gap-2 text-sm transition-all hover:bg-white/10"
                    >
                      <UserPlus className="w-4 h-4" />
                      Selecionar da agenda (experimental)
                    </button>
                  )}

                  {/* Demo mode */}
                  <button
                    id="btn-demo-mode"
                    onClick={handleDemoMode}
                    className="w-full glass text-white/50 hover:text-white/70 font-medium py-3 px-6 rounded-2xl flex items-center justify-center gap-2 text-xs transition-all hover:bg-white/10"
                  >
                    <Info className="w-3.5 h-3.5" />
                    Modo Demo (testar sem contatos)
                  </button>
                </div>

                <p className="text-center text-[11px] text-white/25 mt-8 leading-relaxed">
                  🔒 Seus dados são processados apenas no seu dispositivo.<br />
                  Nenhuma informação é enviada para servidores.
                </p>
              </motion.div>
            )}

            {/* === STEP 2: EDITING === */}
            {step === 2 && (
              <motion.div
                key="step2"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                transition={{ duration: 0.3 }}
                className="space-y-5 flex flex-col h-full"
              >
                {/* Mode Switcher */}
                <div className="glass rounded-2xl p-1 flex gap-1">
                  <button
                    onClick={() => setApplyMode('all')}
                    className={`flex-1 py-2.5 rounded-xl text-sm font-semibold transition-all ${applyMode === 'all'
                      ? 'bg-indigo-600 text-white shadow-lg'
                      : 'text-white/50 hover:text-white/70'
                      }`}
                  >
                    Renomear Todos
                  </button>
                  <button
                    onClick={() => setApplyMode('individual')}
                    className={`flex-1 py-2.5 rounded-xl text-sm font-semibold transition-all ${applyMode === 'individual'
                      ? 'bg-indigo-600 text-white shadow-lg'
                      : 'text-white/50 hover:text-white/70'
                      }`}
                  >
                    Editar Individual
                  </button>
                </div>

                {/* Batch Rename Panel */}
                <AnimatePresence mode="wait">
                  {applyMode === 'all' && (
                    <motion.div
                      key="batch"
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      className="glass-strong rounded-2xl p-5 space-y-4 overflow-hidden"
                    >
                      <div>
                        <label className="block text-[11px] font-semibold text-white/40 uppercase tracking-widest mb-2">
                          Nome Base
                        </label>
                        <div className="relative">
                          <input
                            id="input-base-name"
                            type="text"
                            value={baseName}
                            onChange={(e) => setBaseName(e.target.value)}
                            placeholder="Ex: Cliente VIP"
                            className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white placeholder:text-white/25 focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500/50 transition-all"
                          />
                          <Edit3 className="w-4 h-4 text-white/20 absolute right-4 top-1/2 -translate-y-1/2" />
                        </div>
                      </div>

                      <label className="flex items-center gap-3 p-3 rounded-xl border border-white/5 bg-white/5 cursor-pointer hover:bg-white/10 transition-colors">
                        <div className={`w-5 h-5 rounded-md border-2 flex items-center justify-center transition-all ${autoNumber
                          ? 'bg-indigo-600 border-indigo-500'
                          : 'bg-transparent border-white/20'
                          }`}>
                          {autoNumber && <Check className="w-3 h-3 text-white" />}
                        </div>
                        <input
                          type="checkbox"
                          checked={autoNumber}
                          onChange={(e) => setAutoNumber(e.target.checked)}
                          className="hidden"
                        />
                        <span className="text-sm font-medium text-white/70">Adicionar numeração (1, 2, 3...)</span>
                      </label>

                      <button
                        id="btn-apply-all"
                        onClick={applyBaseNameToAll}
                        disabled={!baseName.trim()}
                        className="w-full bg-indigo-600 hover:bg-indigo-500 disabled:opacity-30 disabled:cursor-not-allowed text-white font-semibold py-3 px-4 rounded-xl transition-all flex items-center justify-center gap-2 text-sm active:scale-[0.97]"
                      >
                        <Sparkles className="w-4 h-4" />
                        Aplicar Nome a Todos
                      </button>
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* Search & Stats */}
                <div className="flex items-center gap-3">
                  <div className="flex-1 relative">
                    <Search className="w-4 h-4 text-white/30 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      id="input-search"
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Buscar contato..."
                      className="w-full bg-white/5 border border-white/10 rounded-xl pl-9 pr-4 py-2.5 text-sm text-white placeholder:text-white/25 focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500/50 transition-all"
                    />
                    {searchQuery && (
                      <button
                        onClick={() => setSearchQuery('')}
                        className="absolute right-3 top-1/2 -translate-y-1/2"
                      >
                        <X className="w-3.5 h-3.5 text-white/30 hover:text-white/60" />
                      </button>
                    )}
                  </div>
                  <button
                    onClick={resetAllNames}
                    className="p-2.5 glass rounded-xl hover:bg-white/10 transition-colors"
                    title="Resetar nomes"
                  >
                    <RotateCcw className="w-4 h-4 text-white/40" />
                  </button>
                </div>

                {/* Stats bar */}
                <div className="flex items-center justify-between px-1">
                  <span className="text-[11px] font-semibold text-white/30 uppercase tracking-wider">
                    {filteredContacts.length} contato{filteredContacts.length !== 1 ? 's' : ''}
                  </span>
                  {changedCount > 0 && (
                    <span className="text-[11px] font-semibold text-indigo-400">
                      {changedCount} alterado{changedCount !== 1 ? 's' : ''}
                    </span>
                  )}
                </div>

                {/* Contact List */}
                <div className="flex-1 overflow-y-auto min-h-[250px] max-h-[45vh] custom-scrollbar space-y-2">
                  <AnimatePresence>
                    {filteredContacts.map((contact, idx) => (
                      <motion.div
                        key={contact.id}
                        layout
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, x: -100 }}
                        transition={{ delay: idx * 0.02 }}
                        className={`glass rounded-xl p-3.5 group transition-all ${contact.newName !== contact.originalName
                          ? 'border-indigo-500/20 bg-indigo-500/5'
                          : ''
                          }`}
                      >
                        {editingContactId === contact.id && applyMode === 'individual' ? (
                          /* Editing mode */
                          <div className="space-y-2">
                            <input
                              autoFocus
                              type="text"
                              value={contact.newName || ''}
                              onChange={(e) => updateContactName(contact.id, e.target.value)}
                              onBlur={() => setEditingContactId(null)}
                              onKeyDown={(e) => { if (e.key === 'Enter') setEditingContactId(null); }}
                              className="w-full bg-white/10 border border-indigo-500/30 rounded-lg px-3 py-2 text-sm text-white focus:ring-2 focus:ring-indigo-500/30 transition-all"
                            />
                            <div className="flex items-center gap-1.5 text-[11px] text-white/30">
                              <span>Original: {contact.originalName}</span>
                              <span>•</span>
                              <Phone className="w-3 h-3 text-green-400/50" />
                              <span className="text-green-400/60">{contact.tel[0] || 'Sem número'}</span>
                              {contact.tel.length > 1 && <span className="text-white/20">+{contact.tel.length - 1}</span>}
                            </div>
                          </div>
                        ) : (
                          /* Display mode */
                          <div className="flex items-center justify-between">
                            <div
                              className={`min-w-0 flex-1 ${applyMode === 'individual' ? 'cursor-pointer' : ''}`}
                              onClick={() => {
                                if (applyMode === 'individual') {
                                  setEditingContactId(contact.id);
                                }
                              }}
                            >
                              <div className="font-medium text-white/90 truncate flex items-center gap-2 text-sm">
                                {contact.newName || contact.originalName}
                                {contact.newName !== contact.originalName && (
                                  <span className="text-[9px] bg-indigo-500/20 text-indigo-300 px-1.5 py-0.5 rounded-md border border-indigo-500/20 font-semibold uppercase tracking-wider">
                                    Editado
                                  </span>
                                )}
                              </div>
                              <div className="flex items-center gap-1.5 text-[11px] mt-1">
                                {contact.originalName !== contact.newName && (
                                  <span className="text-white/20 line-through mr-1">{contact.originalName}</span>
                                )}
                                <Phone className="w-3 h-3 text-green-400/50 shrink-0" />
                                <span className="text-green-400/60 truncate">
                                  {contact.tel[0] || <span className="text-red-400/60">Sem número!</span>}
                                </span>
                                {contact.tel.length > 1 && (
                                  <span className="text-white/20 shrink-0">+{contact.tel.length - 1}</span>
                                )}
                              </div>
                            </div>
                            <div className="flex items-center gap-1.5 opacity-0 group-hover:opacity-100 transition-opacity">
                              {applyMode === 'individual' && (
                                <button
                                  onClick={() => setEditingContactId(contact.id)}
                                  className="p-1.5 rounded-lg hover:bg-white/10 transition-colors"
                                >
                                  <Edit3 className="w-3.5 h-3.5 text-white/40" />
                                </button>
                              )}
                              <button
                                onClick={() => removeContact(contact.id)}
                                className="p-1.5 rounded-lg hover:bg-red-500/20 transition-colors"
                              >
                                <Trash2 className="w-3.5 h-3.5 text-white/30 hover:text-red-400" />
                              </button>
                            </div>
                          </div>
                        )}
                      </motion.div>
                    ))}
                  </AnimatePresence>
                </div>

                {/* Bottom Actions */}
                <div className="pt-2 space-y-3 pb-4">
                  {/* Import more */}
                  <button
                    id="btn-import-more"
                    onClick={() => fileInputRef.current?.click()}
                    className="w-full glass text-white/50 hover:text-white/70 font-medium py-3 px-4 rounded-xl flex items-center justify-center gap-2 text-sm transition-all hover:bg-white/10"
                  >
                    <FileUp className="w-4 h-4" />
                    Importar mais contatos
                  </button>

                  <button
                    id="btn-generate"
                    onClick={handleGenerateFile}
                    disabled={contacts.length === 0}
                    className="w-full bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 active:scale-[0.97] transition-all text-white font-bold py-4 px-6 rounded-2xl shadow-xl shadow-indigo-500/20 flex items-center justify-center gap-2 disabled:opacity-40"
                  >
                    Gerar Arquivo de Atualização
                    <ArrowRight className="w-5 h-5" />
                  </button>
                  <button
                    onClick={() => setStep(1)}
                    className="w-full text-white/30 text-sm font-medium hover:text-white/50 py-2 transition-colors"
                  >
                    Voltar
                  </button>
                </div>
              </motion.div>
            )}

            {/* === STEP 3: EXPORT === */}
            {step === 3 && (
              <motion.div
                key="step3"
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                transition={{ duration: 0.3 }}
                className="space-y-6 text-center py-6"
              >
                {/* Success Icon */}
                <div className="relative w-24 h-24 mx-auto">
                  <div className="absolute inset-0 bg-green-500/20 rounded-full animate-ping" />
                  <div className="relative w-24 h-24 bg-gradient-to-br from-green-500 to-emerald-600 rounded-full flex items-center justify-center shadow-2xl shadow-green-500/30">
                    <Check className="w-12 h-12 text-white" />
                  </div>
                </div>

                <div className="space-y-2">
                  <h2 className="text-2xl font-extrabold gradient-text">Tudo pronto!</h2>
                  <p className="text-white/50 text-sm">
                    Arquivo com <strong className="text-white/70">{contacts.length} contatos</strong> gerado.
                    {changedCount > 0 && (
                      <span className="text-indigo-400"> ({changedCount} alterado{changedCount !== 1 ? 's' : ''})</span>
                    )}
                  </p>
                </div>

                {/* Warning for contacts without phone */}
                {noPhoneCount > 0 && (
                  <div className="bg-amber-500/10 border border-amber-500/20 rounded-xl p-4 text-left flex items-start gap-3">
                    <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
                    <div>
                      <p className="text-amber-200 text-sm font-semibold">{noPhoneCount} contato{noPhoneCount !== 1 ? 's' : ''} sem número</p>
                      <p className="text-amber-200/60 text-xs mt-1">
                        Contatos sem número de telefone não serão reconhecidos pelo iPhone para substituição/merge.
                      </p>
                    </div>
                  </div>
                )}

                {/* Info about phone numbers */}
                <div className="bg-green-500/10 border border-green-500/20 rounded-xl p-4 text-left flex items-start gap-3">
                  <Phone className="w-5 h-5 text-green-400 shrink-0 mt-0.5" />
                  <div>
                    <p className="text-green-200 text-sm font-semibold">Números incluídos ✓</p>
                    <p className="text-green-200/60 text-xs mt-1">
                      O arquivo contém os números de telefone de cada contato. O iPhone usará o número para identificar e atualizar o contato existente.
                    </p>
                  </div>
                </div>

                {/* Download / Share Button */}
                <button
                  id="btn-download"
                  onClick={handleDownload}
                  className="w-full bg-gradient-to-r from-green-600 to-emerald-500 hover:from-green-500 hover:to-emerald-400 active:scale-[0.97] transition-all text-white font-bold py-5 px-6 rounded-2xl shadow-2xl shadow-green-500/20 flex items-center justify-center gap-3 text-lg pulse-glow"
                >
                  <Download className="w-6 h-6" />
                  Compartilhar / Baixar .vcf
                </button>

                {/* Fallback: visible download link for iOS */}
                {fallbackUrl && (
                  <div className="bg-indigo-500/10 border border-indigo-500/20 rounded-xl p-4 space-y-3">
                    <p className="text-indigo-200 text-sm">Se o botão acima não funcionou, toque no link abaixo:</p>
                    <a
                      href={fallbackUrl}
                      download="contatos_atualizados.vcf"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="block w-full bg-indigo-600 hover:bg-indigo-500 text-white font-bold py-4 px-6 rounded-xl text-center transition-all"
                    >
                      📎 Toque aqui para baixar o arquivo
                    </a>
                    <p className="text-white/30 text-xs">Caso apareça um erro, segure o link e escolha "Baixar arquivo vinculado".</p>
                  </div>
                )}

                {/* Instructions */}
                <div className="glass rounded-2xl p-6 text-left space-y-4">
                  <h3 className="font-bold text-white/90 flex items-center gap-2">
                    <Smartphone className="w-5 h-5 text-indigo-400" />
                    Como instalar:
                  </h3>
                  <ol className="space-y-3 text-sm text-white/50">
                    <li className="flex gap-3">
                      <span className="w-6 h-6 rounded-full bg-white/10 flex items-center justify-center text-xs font-bold text-white/60 shrink-0">1</span>
                      <span>Baixe o arquivo <strong className="text-white/70">contatos_atualizados.vcf</strong>.</span>
                    </li>
                    <li className="flex gap-3">
                      <span className="w-6 h-6 rounded-full bg-white/10 flex items-center justify-center text-xs font-bold text-white/60 shrink-0">2</span>
                      <span>Abra o arquivo. O sistema perguntará se deseja adicionar os contatos.</span>
                    </li>
                    <li className="flex gap-3">
                      <span className="w-6 h-6 rounded-full bg-white/10 flex items-center justify-center text-xs font-bold text-white/60 shrink-0">3</span>
                      <span>Toque em <strong className="text-white/70">"Adicionar Todos os {contacts.length} Contatos"</strong> e selecione <strong className="text-white/70">"Atualizar"</strong>.</span>
                    </li>
                  </ol>
                </div>

                <button
                  id="btn-restart"
                  onClick={() => {
                    setStep(1);
                    setContacts([]);
                    setBaseName('');
                    setAutoNumber(false);
                    setSearchQuery('');
                    setEditingContactId(null);
                    setApplyMode('all');
                  }}
                  className="text-indigo-400 font-medium text-sm hover:text-indigo-300 transition-colors"
                >
                  ✨ Começar novo processo
                </button>
              </motion.div>
            )}

          </AnimatePresence>
        </main>
      </div>
    </div>
  );
}
