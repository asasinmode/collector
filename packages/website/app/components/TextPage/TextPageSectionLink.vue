<script setup vapor lang="ts">
defineProps<{
	target: string;
	text: string;
}>();
</script>

<template>
	<NuxtLink :to="`#${target}`">
		<span aria-hidden="true">#</span><span>link to the "{{ text }}" section</span>
	</NuxtLink>
</template>
