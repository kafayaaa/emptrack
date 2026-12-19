<?php

namespace App\Http\Controllers\Api\V1;

use App\Actions\ApprovalChains\ReorderApprovalChainsAction;
use App\Enums\ApprovalRequestType;
use App\Http\Controllers\Controller;
use App\Http\Requests\ApprovalChains\ReorderApprovalChainsRequest;
use App\Http\Requests\ApprovalChains\StoreApprovalChainRequest;
use App\Http\Requests\ApprovalChains\UpdateApprovalChainRequest;
use App\Http\Resources\ApprovalChainResource;
use App\Models\ApprovalChain;
use Illuminate\Database\QueryException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class ApprovalChainController extends Controller
{
    private const TEMP_COMPACT_OFFSET = 10000;

    /**
     * Display approval chain steps ordered by request type and step order.
     */
    public function index(Request $request): AnonymousResourceCollection
    {
        Gate::authorize('viewAny', ApprovalChain::class);

        $query = ApprovalChain::query()
            ->orderBy('request_type')
            ->orderBy('step_order')
            ->orderBy('id');

        if ($request->filled('requestType')) {
            $request->validate([
                'requestType' => ['string', Rule::in(ApprovalRequestType::values())],
            ]);

            $query->where('request_type', $request->string('requestType')->value());
        }

        if ($request->has('isActive')) {
            $query->where('is_active', $request->boolean('isActive'));
        }

        return ApprovalChainResource::collection($query->get());
    }

    /**
     * Store a newly created approval chain step.
     *
     * @throws ValidationException
     */
    public function store(StoreApprovalChainRequest $request): JsonResponse
    {
        Gate::authorize('create', ApprovalChain::class);

        $validated = $request->validated();
        $requestType = (string) $validated['requestType'];

        try {
            $chain = DB::transaction(static function () use ($validated, $requestType): ApprovalChain {
                $stepOrder = $validated['stepOrder'] ?? null;
                if ($stepOrder === null) {
                    $latestStep = ApprovalChain::query()
                        ->where('request_type', $requestType)
                        ->orderByDesc('step_order')
                        ->lockForUpdate()
                        ->first(['id', 'step_order']);
                    $stepOrder = ($latestStep->step_order ?? 0) + 1;
                }

                return ApprovalChain::query()->create([
                    'name' => $validated['name'],
                    'request_type' => $requestType,
                    'step_order' => (int) $stepOrder,
                    'required_position_level' => $validated['requiredPositionLevel'] ?? null,
                    'required_role' => $validated['requiredRole'] ?? null,
                    'is_active' => $validated['isActive'] ?? true,
                ]);
            });
        } catch (QueryException $e) {
            if (in_array((string) $e->getCode(), ['23000', '23505'], true)) {
                throw ValidationException::withMessages([
                    'stepOrder' => ['A step with this stepOrder already exists for the selected requestType.'],
                ]);
            }

            throw $e;
        }

        return (new ApprovalChainResource($chain))
            ->response()
            ->setStatusCode(201);
    }

    /**
     * Display the specified approval chain step.
     */
    public function show(ApprovalChain $approvalChain): ApprovalChainResource
    {
        Gate::authorize('view', $approvalChain);

        return new ApprovalChainResource($approvalChain);
    }

    /**
     * Update the specified approval chain step.
     *
     * @throws ValidationException
     */
    public function update(UpdateApprovalChainRequest $request, ApprovalChain $approvalChain): ApprovalChainResource
    {
        Gate::authorize('update', $approvalChain);

        $validated = $request->validated();
        $fieldMap = [
            'name' => 'name',
            'requestType' => 'request_type',
            'stepOrder' => 'step_order',
            'requiredPositionLevel' => 'required_position_level',
            'requiredRole' => 'required_role',
            'isActive' => 'is_active',
        ];

        $attributes = [];
        foreach ($fieldMap as $inputKey => $column) {
            if (array_key_exists($inputKey, $validated)) {
                $attributes[$column] = $validated[$inputKey];
            }
        }

        try {
            DB::transaction(static function () use ($approvalChain, $attributes): void {
                $approvalChain->update($attributes);
            });
        } catch (QueryException $e) {
            if (in_array((string) $e->getCode(), ['23000', '23505'], true)) {
                throw ValidationException::withMessages([
                    'stepOrder' => ['A step with this stepOrder already exists for the selected requestType.'],
                ]);
            }

            throw $e;
        }

        return new ApprovalChainResource($approvalChain->fresh() ?? $approvalChain);
    }

    /**
     * Remove the specified approval chain step and compact remaining step orders.
     */
    public function destroy(ApprovalChain $approvalChain): JsonResponse
    {
        Gate::authorize('delete', $approvalChain);

        DB::transaction(static function () use ($approvalChain): void {
            $requestType = $approvalChain->request_type->value;
            $approvalChain->delete();

            $remaining = ApprovalChain::query()
                ->where('request_type', $requestType)
                ->orderBy('step_order')
                ->orderBy('id')
                ->lockForUpdate()
                ->get();

            foreach ($remaining as $index => $step) {
                $step->update(['step_order' => self::TEMP_COMPACT_OFFSET + $index + 1]);
            }

            foreach ($remaining as $index => $step) {
                $step->update(['step_order' => $index + 1]);
            }
        });

        return response()->json([
            'success' => true,
            'message' => 'Approval chain step deleted successfully.',
        ]);
    }

    /**
     * Atomically reorder steps within a requestType (supporting dnd-kit drag-and-drop).
     */
    public function reorder(
        ReorderApprovalChainsRequest $request,
        ReorderApprovalChainsAction $action,
    ): AnonymousResourceCollection {
        Gate::authorize('reorder', ApprovalChain::class);

        $validated = $request->validated();
        /** @var list<int> $orderedIds */
        $orderedIds = array_map('intval', $validated['orderedIds']);

        $reordered = $action->execute((string) $validated['requestType'], $orderedIds);

        return ApprovalChainResource::collection($reordered);
    }
}
