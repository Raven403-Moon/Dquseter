import { useStore, type Language } from '@/composables/store';
import ko, { type MessageKey } from './ko';
import en from './en';

const dictionaries: Record<Language, Record<MessageKey, string>> = { ko, en };

/**
 * Translate a key for the current language. Reads the reactive language setting,
 * so templates that call `t()` re-render when the language changes.
 */
export function t(key: MessageKey, params?: Record<string, string | number>): string {
    const lang = useStore().settings.value.language;
    let text: string = (dictionaries[lang] ?? ko)[key] ?? ko[key] ?? key;
    if (params) {
        for (const [k, v] of Object.entries(params)) text = text.split(`{${k}}`).join(String(v));
    }
    return text;
}

export type { MessageKey };
