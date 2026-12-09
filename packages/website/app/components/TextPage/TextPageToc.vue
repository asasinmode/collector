<script setup vapor lang="ts">
const headingId = useId();
const listId = useId();
const isExpanded = ref(true);
</script>

<template>
	<nav :aria-labelledby="headingId">
		<h2 :id="headingId">contents</h2>
		<button type="button" :aria-expanded="isExpanded" :aria-controls="listId" @click="isExpanded = !isExpanded">
			[<span>{{ isExpanded ? 'hide' : 'show' }}</span
			><span> contents</span>]
		</button>
		<ul :id="listId" :hidden="!isExpanded">
			<slot />
		</ul>
	</nav>
</template>
