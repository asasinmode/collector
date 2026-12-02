<script setup vapor lang="ts">
withDefaults(
	defineProps<{
		tag?: string;
		id: string;
		text: string;
	}>(),
	{
		tag: 'h2',
	},
);
</script>

<template>
	<component :is="tag" :id>
		{{ text }}
		<TextPageSectionLink :target="id" :text />
	</component>
</template>
