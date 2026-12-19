package com.zacmods.herostoolkit.client;

import java.util.List;

import com.zacmods.herostoolkit.HookshotItem;
import com.zacmods.herostoolkit.HookshotMod;

import net.minecraft.ChatFormatting;
import net.minecraft.network.chat.Component;
import net.minecraft.world.item.ItemStack;

import net.fabricmc.api.ClientModInitializer;
import net.fabricmc.fabric.api.client.item.v1.ItemTooltipCallback;
import net.minecraft.client.core.registries.BuiltInClientRegistries;
import net.minecraft.client.renderer.entity.EntityRenderers;

public class HookshotClient implements ClientModInitializer {
	@Override
	public void onInitializeClient() {
		EntityRenderers.register(BuiltInClientRegistries.ENTITY_RENDERER, HookshotMod.HOOK_ENTITY, HookshotRenderer::new);
		EntityRenderers.register(BuiltInClientRegistries.ENTITY_RENDERER, HookshotMod.BOOMERANG_ENTITY, BoomerangRenderer::new);
		EntityRenderers.register(BuiltInClientRegistries.ENTITY_RENDERER, HookshotMod.SEED_ENTITY, SeedRenderer::new);

		// Short "how to use it" lines under each item's name. The text lives in lang/en_us.json.
		ItemTooltipCallback.EVENT.register((stack, context, flag, lines) -> addHowToUse(stack, lines));
	}

	private static void addHowToUse(ItemStack stack, List<Component> lines) {
		if (stack.is(HookshotMod.HOOKSHOT)) {
			boolean travel = HookshotItem.isTravelMode(stack);
			lines.add(gray("tooltip.heros_toolkit.hookshot.fire"));
			lines.add(gray("tooltip.heros_toolkit.hookshot.switch"));
			lines.add(Component.translatable("tooltip.heros_toolkit.hookshot.mode",
					Component.translatable(travel ? "tooltip.heros_toolkit.mode.travel" : "tooltip.heros_toolkit.mode.fetch")
							.withStyle(travel ? ChatFormatting.AQUA : ChatFormatting.RED))
					.withStyle(ChatFormatting.GRAY));
		} else if (stack.is(HookshotMod.BOOMERANG)) {
			lines.add(gray("tooltip.heros_toolkit.boomerang.use"));
			lines.add(gray("tooltip.heros_toolkit.boomerang.info"));
		} else if (stack.is(HookshotMod.SLINGSHOT)) {
			lines.add(gray("tooltip.heros_toolkit.slingshot.use"));
			lines.add(gray("tooltip.heros_toolkit.slingshot.ammo"));
		}
	}

	private static Component gray(String key) {
		return Component.translatable(key).withStyle(ChatFormatting.GRAY);
	}
}
