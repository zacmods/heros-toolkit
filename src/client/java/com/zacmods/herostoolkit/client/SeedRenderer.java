package com.zacmods.herostoolkit.client;

import com.zacmods.herostoolkit.SeedProjectile;
import com.mojang.blaze3d.vertex.PoseStack;
import com.mojang.math.Axis;

import net.minecraft.client.Minecraft;
import net.minecraft.client.renderer.SubmitNodeCollector;
import net.minecraft.client.renderer.entity.EntityRenderer;
import net.minecraft.client.renderer.entity.EntityRendererProvider;
import net.minecraft.client.renderer.entity.state.EntityRenderState;
import net.minecraft.client.renderer.item.ItemModelResolver;
import net.minecraft.client.renderer.item.ItemStackRenderState;
import net.minecraft.client.renderer.state.level.CameraRenderState;
import net.minecraft.client.renderer.texture.OverlayTexture;
import net.minecraft.world.item.ItemDisplayContext;

/** Draws a flying seed as a small tumbling copy of its item. */
public class SeedRenderer extends EntityRenderer<SeedProjectile, SeedRenderer.State> {
	private static final float SCALE = 0.45F;
	private static final float TUMBLE_DEGREES_PER_TICK = 30.0F;

	public SeedRenderer(EntityRendererProvider.Context context) {
		super(context);
	}

	@Override
	public State createRenderState() {
		return new State();
	}

	@Override
	public void extractRenderState(SeedProjectile entity, State state, float partialTick) {
		super.extractRenderState(entity, state, partialTick);
		// Looked up on each draw (never in the constructor; see HookshotRenderer).
		ItemModelResolver resolver = Minecraft.getInstance().getItemModelResolver();
		resolver.updateForTopItem(state.item, entity.getSeed().getDefaultInstance(), ItemDisplayContext.GROUND, entity.level(), null, 0);
	}

	@Override
	public void submit(State state, PoseStack poseStack, SubmitNodeCollector collector, CameraRenderState camera) {
		poseStack.pushPose();
		poseStack.mulPose(Axis.YP.rotation((float) Math.toRadians(state.ageInTicks * TUMBLE_DEGREES_PER_TICK)));
		poseStack.scale(SCALE, SCALE, SCALE);
		state.item.submit(poseStack, collector, state.lightCoords, OverlayTexture.NO_OVERLAY, 0);
		poseStack.popPose();
		super.submit(state, poseStack, collector, camera);
	}

	public static class State extends EntityRenderState {
		public final ItemStackRenderState item = new ItemStackRenderState();
	}
}
