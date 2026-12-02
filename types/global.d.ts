/* Funções que o motor original (public/legacy/engine.html) e a interface trocam pela janela. */
export {};
declare global {
  interface Window {
    __legacyToast?: (msg: string, action?: any) => void;
    __speak?: (text: string) => Promise<boolean>;
    SpeechRecognition?: any;
    webkitSpeechRecognition?: any;
    [key: string]: any;
  }
}
