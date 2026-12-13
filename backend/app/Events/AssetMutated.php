<?php

namespace App\Events;

use App\Models\Asset;
use Illuminate\Foundation\Events\Dispatchable;
use Illuminate\Queue\SerializesModels;

class AssetMutated
{
    use Dispatchable;
    use SerializesModels;

    public function __construct(
        public readonly ?Asset $asset,
        public readonly string $action,
    ) {
        //
    }
}
