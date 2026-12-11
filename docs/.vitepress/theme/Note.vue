<!-- 音名胶囊：<Note m="60" /> 或 <Note m="71" label="C♭5" />。点一下发声。 -->
<script setup lang="ts">
import { computed } from 'vue';
import { noteName, playMidi } from './synth';

const props = defineProps<{ m: string | number; label?: string }>();
const midi = computed(() => Number(props.m));
const text = computed(() => props.label || noteName(midi.value));
</script>

<template>
  <button class="note-chip" type="button" :title="`播放 ${text}`" @click="playMidi(midi)">
    {{ text }}
  </button>
</template>
