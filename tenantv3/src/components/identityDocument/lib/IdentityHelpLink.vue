<template>
  <p class="identity-help fr-text--sm fr-mb-3w">
    <VIcon
      name="ri:information-line"
      color="var(--text-action-high-blue-france)"
      class="identity-help-icon"
      aria-hidden="true"
    />
    <span>
      {{ t('online-help') }}
      <a
        :href="href"
        target="_blank"
        rel="noopener noreferrer"
        :title="`${t('which-documents')} - ${t('new-window')}`"
        >{{ t('which-documents') }}</a
      >
    </span>
  </p>
</template>

<script setup lang="ts">
import { VIcon } from '@gouvminint/vue-dsfr'
import { useI18n } from 'vue-i18n'

defineProps<{ href: string }>()
const { t } = useI18n()
</script>

<style scoped>
.identity-help {
  display: flex;
  align-items: flex-start;
  gap: 0.5rem;
  padding: 0.625rem;
  background-color: var(--background-alt-blue-france);
}
.identity-help-icon {
  flex-shrink: 0;
  margin-top: 0.25rem;
}
</style>

<i18n lang="json">
{
  "en": {
    "online-help": "Online help:",
    "which-documents": "which documents prove your identity?",
    "new-window": "new window"
  },
  "fr": {
    "online-help": "Aide en ligne :",
    "which-documents": "quels documents justifient votre identité ?",
    "new-window": "nouvelle fenêtre"
  }
}
</i18n>
