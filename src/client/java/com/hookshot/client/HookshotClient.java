package com.hookshot.client;

import java.util.List;

import com.hookshot.HookshotItem;
import com.hookshot.HookshotMod;

import net.minecraft.ChatFormatting;
import net.minecraft.network.chat.Component;
import net.minecraft.world.item.ItemStack;

import net.fabricmc.api.ClientModInitializer;
import net.fabricmc.fabric.api.client.item.v1.ItemTooltipCallback;
import net.fabricmc.fabric.api.client.rendering.v1.EntityRendererRegistry;

public class HookshotClient implements ClientModInitializer {
	@Override
	public void onInitializeClient() {
		EntityRendererRegistry.register(HookshotMod.HOOK_ENTITY, HookshotRenderer::new);
		EntityRendererRegistry.register(HookshotMod.BOOMERANG_ENTITY, BoomerangRenderer::new);
		EntityRendererRegistry.register(HookshotMod.SEED_ENTITY, SeedRenderer::new);

		// Short "how to use it" lines under each item's name. The text lives in lang/en_us.json.
		ItemTooltipCallback.EVENT.register((stack, context, flag, lines) -> addHowToUse(stack, lines));
	}

	private static void addHowToUse(ItemStack stack, List<Component> lines) {
		if (stack.is(HookshotMod.HOOKSHOT)) {
			boolean travel = HookshotItem.isTravelMode(stack);
			lines.add(gray("tooltip.hookshot.hookshot.fire"));
			lines.add(gray("tooltip.hookshot.hookshot.switch"));
			lines.add(Component.translatable("tooltip.hookshot.hookshot.mode",
					Component.translatable(travel ? "tooltip.hookshot.mode.travel" : "tooltip.hookshot.mode.fetch")
							.withStyle(travel ? ChatFormatting.AQUA : ChatFormatting.RED))
					.withStyle(ChatFormatting.GRAY));
		} else if (stack.is(HookshotMod.BOOMERANG)) {
			lines.add(gray("tooltip.hookshot.boomerang.use"));
			lines.add(gray("tooltip.hookshot.boomerang.info"));
		} else if (stack.is(HookshotMod.SLINGSHOT)) {
			lines.add(gray("tooltip.hookshot.slingshot.use"));
			lines.add(gray("tooltip.hookshot.slingshot.ammo"));
		}
	}

	private static Component gray(String key) {
		return Component.translatable(key).withStyle(ChatFormatting.GRAY);
	}
}
