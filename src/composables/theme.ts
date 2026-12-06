import { createGlobalState, usePreferredDark } from '@vueuse/core';
import { computed, watchEffect } from 'vue';
import { useStore } from './store';

/**
 * Resolves the theme setting ('system' → OS preference) and applies it to <html>
 * (`class="light"` switches the CSS color tokens) along with the `lang` attribute.
 */
export const useResolvedTheme = createGlobalState(() => {
    const { settings } = useStore();
    const prefersDark = usePreferredDark();

    const resolved = computed<'dark' | 'light'>(() => {
        const mode = settings.value.theme;
        if (mode === 'system') return prefersDark.value ? 'dark' : 'light';
        return mode;
    });

    watchEffect(() => {
        const root = document.documentElement;
        root.classList.toggle('light', resolved.value === 'light');
        root.lang = settings.value.language;
    });

    return resolved;
});
