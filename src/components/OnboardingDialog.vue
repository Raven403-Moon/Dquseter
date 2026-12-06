<script setup lang="ts">
import { onMounted, ref, useTemplateRef } from 'vue';
import { useStore, type Language, type RunnerWindowMode } from '@/composables/store';
import { isTauriApp } from '@/constants/constants';
import { t } from '@/i18n';
import AppLogo from './AppLogo.vue';
import WindowModePicker from './WindowModePicker.vue';

const { settings } = useStore();
const dialog = useTemplateRef<HTMLDialogElement>('dialog');
const mode = ref<RunnerWindowMode>(settings.value.runnerWindow);
const inApp = isTauriApp();

const languages: { id: Language; label: string }[] = [
    { id: 'ko', label: '한국어' },
    { id: 'en', label: 'English' },
];

onMounted(() => {
    if (!settings.value.onboarded) dialog.value?.showModal();
});

function finish() {
    settings.value.runnerWindow = mode.value;
    settings.value.onboarded = true;
    dialog.value?.close();
}
</script>

<template>
    <dialog ref="dialog"
        class="m-auto w-[560px] max-w-[calc(100vw-32px)] rounded-lg bg-dq-bg p-0 text-dq-text shadow-2xl backdrop:bg-black/70"
        @cancel.prevent>
        <div class="px-6 pt-6">
            <div class="flex items-center gap-3">
                <AppLogo :size="40" />
                <div class="flex-1">
                    <h2 class="text-xl font-bold text-dq-strong">{{ t('onboard.title') }}</h2>
                    <p class="text-sm text-dq-muted">{{ t('onboard.subtitle') }}</p>
                </div>
                <div class="flex self-start rounded bg-dq-bg-3 p-0.5 text-xs">
                    <button v-for="l in languages" :key="l.id" class="h-7 rounded px-2.5"
                        :class="settings.language === l.id ? 'bg-dq-bg text-dq-strong shadow-sm' : 'text-dq-muted'"
                        @click="settings.language = l.id">{{ l.label }}</button>
                </div>
            </div>

            <h3 class="mt-6 text-sm font-semibold text-dq-strong">{{ t('onboard.windowQ') }}</h3>
            <p class="mb-3 mt-0.5 text-[13px] text-dq-muted">{{ t('onboard.windowHint') }}</p>
            <WindowModePicker v-model="mode" />

            <h3 class="mt-6 text-sm font-semibold text-dq-strong">{{ t('onboard.check') }}</h3>
            <ol class="mt-2 list-decimal space-y-1.5 pl-5 text-[13px] text-dq-text/90 marker:text-dq-muted">
                <li>{{ t('onboard.check1') }}</li>
                <li>{{ t('onboard.check2') }}</li>
            </ol>
            <p v-if="!inApp" class="mt-2 text-[13px] text-dq-yellow">{{ t('onboard.checkPreview') }}</p>
        </div>
        <div class="mt-6 flex justify-end bg-dq-bg-2 px-6 py-4">
            <button class="dq-btn-primary h-[38px] px-6 text-sm" @click="finish">{{ t('onboard.start') }}</button>
        </div>
    </dialog>
</template>
