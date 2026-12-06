<script setup lang="ts">
import { onMounted } from 'vue';
import MainLayout from './components/MainLayout.vue';
import ToastStack from './components/ToastStack.vue';
import OnboardingDialog from './components/OnboardingDialog.vue';
import { Pages, useGlobalState } from './composables/app-state';
import { useGameDB } from './composables/fetch-gamelist';
import { useSessions } from './composables/sessions';
import { useResolvedTheme } from './composables/theme';
import QuestsView from './pages/QuestsView.vue';
import BadgesView from './pages/BadgesView.vue';
import RunningView from './pages/RunningView.vue';
import SettingsView from './pages/SettingsView.vue';
import AdvancedView from './pages/AdvancedView.vue';

const { page } = useGlobalState();
const { fetchGameList } = useGameDB();
// Start the session manager (ticker + health checks) once for the whole app.
useSessions();
// Apply light/dark theme + <html lang> globally.
useResolvedTheme();

onMounted(() => fetchGameList());
</script>

<template>
    <MainLayout>
        <!-- v-show keeps scroll position / search state when switching pages -->
        <QuestsView v-show="page === Pages.QUESTS" />
        <BadgesView v-show="page === Pages.BADGES" />
        <RunningView v-show="page === Pages.RUNNING" />
        <AdvancedView v-show="page === Pages.ADVANCED" />
        <SettingsView v-show="page === Pages.SETTINGS" />
    </MainLayout>
    <ToastStack />
    <OnboardingDialog />
</template>
