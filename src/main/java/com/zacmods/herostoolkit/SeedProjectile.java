package com.zacmods.herostoolkit;

import java.util.HashSet;
import java.util.Set;

import org.jspecify.annotations.Nullable;

import net.minecraft.core.BlockPos;
import net.minecraft.core.particles.ParticleTypes;
import net.minecraft.core.registries.BuiltInRegistries;
import net.minecraft.network.syncher.EntityDataAccessor;
import net.minecraft.network.syncher.EntityDataSerializers;
import net.minecraft.network.syncher.SynchedEntityData;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.tags.BlockTags;
import net.minecraft.world.damagesource.DamageSource;
import net.minecraft.world.entity.Entity;
import net.minecraft.world.entity.EntityType;
import net.minecraft.world.entity.LivingEntity;
import net.minecraft.world.entity.item.ItemEntity;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.entity.projectile.Projectile;
import net.minecraft.world.entity.projectile.ProjectileUtil;
import net.minecraft.world.item.BlockItem;
import net.minecraft.world.item.Item;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.Items;
import net.minecraft.world.level.Level;
import net.minecraft.world.level.block.Blocks;
import net.minecraft.world.level.block.ButtonBlock;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.level.block.state.properties.BlockStateProperties;
import net.minecraft.world.phys.BlockHitResult;
import net.minecraft.world.phys.EntityHitResult;
import net.minecraft.world.phys.HitResult;
import net.minecraft.world.phys.Vec3;

/**
 * A seed fired from the slingshot. Arcs like a light arrow. Hitting farmland plants it; hitting anything
 * else may drop it back as an item. Rings bells, sets off target blocks and presses wooden buttons.
 */
public class SeedProjectile extends Projectile {
	private static final double GRAVITY = 0.03;
	private static final double DRAG = 0.99;
	private static final float DROP_BACK_CHANCE = 0.5F;
	private static final int MAX_LIFE_TICKS = 200;

	/** Which seed this is (item registry id), synced so the client draws the right one. */
	private static final EntityDataAccessor<Integer> DATA_SEED =
			SynchedEntityData.defineId(SeedProjectile.class, EntityDataSerializers.INT);

	// Server-side only
	private float damage = SlingshotItem.BASE_DAMAGE;
	private boolean canPlant = true; // false for Multishot's extra seeds
	private int sowingRadius;        // Sowing: 0 = one crop, 1 = 3x3, 2 = 5x5
	private int piercesLeft;         // Piercing: how many more mobs it can pass through
	private int knockback;           // Knockback
	private ItemStack weapon = ItemStack.EMPTY; // copy of the slingshot, for Looting
	private final Set<Integer> pierced = new HashSet<>();

	public SeedProjectile(EntityType<? extends SeedProjectile> type, Level level) {
		super(type, level);
		this.noPhysics = true; // moved by hand, with our own hit checks
	}

	public static void shoot(Level level, Player shooter, Item seed, float damage, double speed, float yawOffset,
			boolean canPlant, int sowingRadius, int piercing, int knockback, ItemStack weapon) {
		SeedProjectile projectile = new SeedProjectile(HookshotMod.SEED_ENTITY.get(), level);
		projectile.setOwner(shooter);
		projectile.entityData.set(DATA_SEED, BuiltInRegistries.ITEM.getId(seed));
		projectile.damage = damage;
		projectile.canPlant = canPlant;
		projectile.sowingRadius = sowingRadius;
		projectile.piercesLeft = piercing;
		projectile.knockback = knockback;
		projectile.weapon = weapon;

		Vec3 direction = SlingshotItem.aim(shooter, yawOffset);
		Vec3 start = shooter.getEyePosition().add(direction.scale(0.4)).subtract(0.0, 0.1, 0.0);
		projectile.setPos(start.x, start.y, start.z);
		projectile.setDeltaMovement(direction.scale(speed));
		level.addFreshEntity(projectile);
	}

	public Item getSeed() {
		Item item = BuiltInRegistries.ITEM.byId(this.entityData.get(DATA_SEED));
		return item == null || item == Items.AIR ? Items.WHEAT_SEEDS : item;
	}

	@Override
	protected void defineSynchedData(SynchedEntityData.Builder builder) {
		builder.define(DATA_SEED, BuiltInRegistries.ITEM.getId(Items.WHEAT_SEEDS));
	}

	@Override
	protected boolean canHitEntity(Entity target) {
		return !pierced.contains(target.getId()) && super.canHitEntity(target);
	}

	@Override
	public boolean hurtServer(ServerLevel level, DamageSource source, float amount) {
		return false;
	}

	@Override
	public void tick() {
		super.tick();
		if (!(level() instanceof ServerLevel serverLevel)) {
			return; // the client just shows the position the server sends
		}
		if (this.tickCount > MAX_LIFE_TICKS) {
			discard();
			return;
		}

		HitResult hit = ProjectileUtil.getHitResultOnMoveVector(this, this::canHitEntity);
		if (hit.getType() != HitResult.Type.MISS) {
			Vec3 at = hit.getLocation();
			setPos(at.x, at.y, at.z);
			this.hitTargetOrDeflectSelf(hit); // -> onHitEntity / onHitBlock
			return;
		}

		Vec3 velocity = getDeltaMovement();
		Vec3 next = position().add(velocity);
		setPos(next.x, next.y, next.z);
		setDeltaMovement(velocity.scale(DRAG).add(0.0, -GRAVITY, 0.0));

		// Torchflower seeds leave a little glowing trail.
		if (getSeed() == Items.TORCHFLOWER_SEEDS) {
			serverLevel.sendParticles(ParticleTypes.END_ROD, getX(), getY(), getZ(), 1, 0.0, 0.0, 0.0, 0.0);
		}
	}

	@Override
	protected void onHitEntity(EntityHitResult result) {
		super.onHitEntity(result);
		if (!(level() instanceof ServerLevel serverLevel)) {
			return;
		}
		Entity target = result.getEntity();
		if (getOwner() instanceof Player player) {
			HookshotEnchantments.hitWithWeapon(player, weapon,
					() -> target.hurtServer(serverLevel, damageSources().playerAttack(player), damage));
		} else {
			target.hurtServer(serverLevel, damageSources().generic(), damage);
		}
		if (knockback > 0 && target instanceof LivingEntity living) {
			Vec3 push = getDeltaMovement();
			HookshotEnchantments.shove(living, 0.5 * knockback, push); // shove it along the flight path
		}
		playSound(HookshotEntity.sound("entity.arrow.hit"), 0.6F, 1.8F);
		if (piercesLeft > 0) {
			// Piercing: keep flying through to the next target.
			piercesLeft--;
			pierced.add(target.getId());
			return;
		}
		maybeDropBack(serverLevel, position());
		discard();
	}

	@Override
	protected void onHitBlock(BlockHitResult result) {
		super.onHitBlock(result); // bells ring, target blocks fire, like any projectile
		if (!(level() instanceof ServerLevel serverLevel)) {
			return;
		}
		BlockPos pos = result.getBlockPos();
		BlockState state = serverLevel.getBlockState(pos);
		Player shooter = getOwner() instanceof Player player ? player : null;

		// Wooden buttons get pressed, like an arrow would.
		if (state.is(BlockTags.WOODEN_BUTTONS) && !state.getValue(BlockStateProperties.POWERED)
				&& state.getBlock() instanceof ButtonBlock button) {
			button.press(state, serverLevel, pos, shooter);
		}

		if (canPlant && tryPlant(serverLevel, pos, shooter)) {
			discard();
			return;
		}

		playSound(HookshotEntity.sound("entity.arrow.hit"), 0.4F, 2.0F);
		Vec3 face = new Vec3(result.getDirection().getStepX(), result.getDirection().getStepY(), result.getDirection().getStepZ());
		maybeDropBack(serverLevel, result.getLocation().add(face.scale(0.2)));
		discard();
	}

	/** Plants the seed if it landed on farmland. With Sowing, plants the nearby farmland too, using more seeds. */
	private boolean tryPlant(ServerLevel level, BlockPos hitPos, @Nullable Player shooter) {
		Item seed = getSeed();
		if (!(seed instanceof BlockItem blockItem) || !level.getBlockState(hitPos).is(Blocks.FARMLAND)) {
			return false;
		}
		BlockState crop = blockItem.getBlock().defaultBlockState();

		boolean plantedAny = false;
		// Center first, then rings outward.
		for (int ring = 0; ring <= sowingRadius; ring++) {
			for (int dx = -ring; dx <= ring; dx++) {
				for (int dz = -ring; dz <= ring; dz++) {
					if (Math.max(Math.abs(dx), Math.abs(dz)) != ring) {
						continue;
					}
					BlockPos soil = hitPos.offset(dx, 0, dz);
					BlockPos above = soil.above();
					if (!level.getBlockState(soil).is(Blocks.FARMLAND) || !level.getBlockState(above).isAir()
							|| !crop.canSurvive(level, above) || !this.mayInteract(level, above)) {
						continue;
					}
					// The fired seed pays for the first crop; every extra one needs a seed from the inventory.
					if (plantedAny && (shooter == null || !SlingshotItem.consumeSeed(shooter, seed))) {
						return true;
					}
					level.setBlock(above, crop, 3);
					plantedAny = true;
				}
			}
		}
		if (plantedAny) {
			playSound(HookshotEntity.sound("item.crop.plant"), 1.0F, 1.0F);
		}
		return plantedAny;
	}

	private void maybeDropBack(ServerLevel level, Vec3 at) {
		if (canPlant && this.random.nextFloat() < DROP_BACK_CHANCE) {
			ItemEntity item = new ItemEntity(level, at.x, at.y, at.z, new ItemStack(getSeed()));
			item.setDeltaMovement(Vec3.ZERO);
			level.addFreshEntity(item);
		}
	}
}
