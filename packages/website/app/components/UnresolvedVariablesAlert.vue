<script setup vapor lang="ts">
const { reportAnIssue } = useDialogs();
</script>

<template>
	<p class="alert warning">
		Some variables weren't resolved correctly. Please <button @click="reportAnIssue">report this issue</button>
		<Icon class="i-ph:warning-light" />
	</p>
</template>
